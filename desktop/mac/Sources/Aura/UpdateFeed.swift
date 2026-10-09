import AuraCore
import Foundation

/// Слушает будущую ленту сервиса обновлений. Пока сервиса нет, ошибки только пишутся в журнал и соединение повторяется.
enum UpdateFeed {
    static func watch(
        manifestURL: String,
        platform: String,
        onOffer: @escaping @MainActor (UpdateOffer) -> Void
    ) async {
        guard let url = UpdateCheck.feedURL(manifestURL: manifestURL, platform: platform) else { return }
        var reported = false
        while !Task.isCancelled {
            do {
                var request = URLRequest(url: url)
                request.timeoutInterval = 60
                request.setValue("text/event-stream", forHTTPHeaderField: "Accept")
                let (bytes, response) = try await URLSession.shared.bytes(for: request)
                guard let http = response as? HTTPURLResponse, (200 ..< 300).contains(http.statusCode) else {
                    throw URLError(.badServerResponse)
                }
                reported = false
                var eventName = "message"
                for try await line in bytes.lines {
                    if Task.isCancelled { return }
                    if line.isEmpty {
                        eventName = "message"
                        continue
                    }
                    if line.hasPrefix(":") { continue }
                    if line.hasPrefix("event:") {
                        eventName = line.dropFirst(6).trimmingCharacters(in: .whitespaces)
                        continue
                    }
                    guard line.hasPrefix("data:") else { continue }
                    guard eventName == "desktop-update" || eventName == "message" else { continue }
                    let payload = line.dropFirst(5).trimmingCharacters(in: .whitespaces)
                    guard let data = payload.data(using: .utf8),
                          let offer = UpdateCheck.offer(from: data, current: AppVersion.current, platform: platform) else { continue }
                    await onOffer(offer)
                }
            } catch {
                if Task.isCancelled { return }
                if !reported {
                    Log.info("Лента обновлений пока недоступна")
                    reported = true
                }
                try? await Task.sleep(nanoseconds: 8_000_000_000)
            }
        }
    }
}
