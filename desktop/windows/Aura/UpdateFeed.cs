using System.Net.Http.Headers;
using Aura.Core;

namespace Aura.Desktop;

static class UpdateFeed
{
    public static async Task WatchAsync(string manifestUrl, string platform, Action<UpdateOffer> onOffer, CancellationToken cancel)
    {
        var feed = UpdateCheck.FeedUrl(manifestUrl, platform);
        if (feed is null) return;
        using var client = new HttpClient { Timeout = Timeout.InfiniteTimeSpan };
        var reported = false;
        while (!cancel.IsCancellationRequested)
        {
            try
            {
                using var request = new HttpRequestMessage(HttpMethod.Get, feed);
                request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("text/event-stream"));
                using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancel);
                response.EnsureSuccessStatusCode();
                reported = false;
                await using var stream = await response.Content.ReadAsStreamAsync(cancel);
                using var reader = new StreamReader(stream);
                var eventName = "message";
                while (!cancel.IsCancellationRequested)
                {
                    var line = await reader.ReadLineAsync(cancel);
                    if (line is null) break;
                    if (line.Length == 0)
                    {
                        eventName = "message";
                        continue;
                    }
                    if (line.StartsWith(':')) continue;
                    if (line.StartsWith("event:", StringComparison.Ordinal))
                    {
                        eventName = line[6..].Trim();
                        continue;
                    }
                    if (!line.StartsWith("data:", StringComparison.Ordinal)) continue;
                    if (eventName is not ("desktop-update" or "message")) continue;
                    var payload = line[5..].Trim();
                    var offer = UpdateCheck.Offer(payload, AppVersion.Current, platform);
                    if (offer is not null) onOffer(offer);
                }
            }
            catch (OperationCanceledException)
            {
                return;
            }
            catch (Exception)
            {
                if (!reported)
                {
                    Log.Info("Лента обновлений пока недоступна");
                    reported = true;
                }
                try { await Task.Delay(TimeSpan.FromSeconds(8), cancel); }
                catch (OperationCanceledException) { return; }
            }
        }
    }
}
