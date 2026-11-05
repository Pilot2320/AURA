using System.Text.Json;
using Aura.Core;
using Microsoft.Web.WebView2.Core;

namespace Aura.Desktop;

internal static class StreamingTools
{
    private const string Prefix = "/__aura_streaming_v2/";
    private static readonly Dictionary<string, string> Assets = new(StringComparer.Ordinal)
    {
        ["studio.css"] = "text/css",
        ["worker.js"] = "text/javascript",
        ["effects.js"] = "text/javascript",
        ["catalog.json"] = "application/json; charset=utf-8",
        ["audio-gate.js"] = "text/javascript",
        ["vision.js"] = "text/javascript",
        ["vision_wasm_internal.js"] = "text/javascript",
        ["vision_wasm_nosimd_internal.js"] = "text/javascript",
        ["vision_wasm_internal.wasm"] = "application/wasm",
        ["vision_wasm_nosimd_internal.wasm"] = "application/wasm",
        ["selfie_segmenter.tflite"] = "application/octet-stream",
        ["blaze_face_short_range.tflite"] = "application/octet-stream",
    };

    public static string Configuration(Settings settings) => JsonSerializer.Serialize(new
    {
        background = settings.StreamingBackground,
        mask = settings.StreamingMask,
        capture = (settings.StudioCapture ?? new StudioCaptureSettings()) with
        {
            EchoCancellation = settings.EchoCancellation,
            AutoGainControl = settings.AutoGain,
        },
        noiseSuppression = settings.NoiseSuppression,
        voice = settings.VoiceStudio,
    }, JsonOpts.Options);

    public static void ServeAssets(CoreWebView2 core, CoreWebView2Environment environment, Uri origin)
    {
        var assetBase = origin.GetLeftPart(UriPartial.Authority) + Prefix;
        core.AddWebResourceRequestedFilter(assetBase + "*", CoreWebView2WebResourceContext.All,
            CoreWebView2WebResourceRequestSourceKinds.All);
        core.WebResourceRequested += (_, args) =>
        {
            if (!Uri.TryCreate(args.Request.Uri, UriKind.Absolute, out var request) ||
                !request.AbsoluteUri.StartsWith(assetBase, StringComparison.Ordinal)) return;
            var path = request.AbsolutePath[Prefix.Length..];
            if (args.Request.Method != "GET" || !Assets.TryGetValue(path, out var type))
            {
                args.Response = environment.CreateWebResourceResponse(null, 404, "Not Found", "");
                return;
            }

            var stream = path == "catalog.json" ? StudioCatalog.Open() :
                typeof(StreamingTools).Assembly.GetManifestResourceStream("Streaming.assets." + path);
            if (stream is null)
            {
                args.Response = environment.CreateWebResourceResponse(null, 404, "Not Found", "");
                return;
            }
            // This CSP applies only to the packaged worker and its assets.
            var headers = $"Content-Type: {type}\r\n" +
                "Cache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n" +
                "Cross-Origin-Resource-Policy: same-origin\r\n" +
                $"Content-Security-Policy: default-src 'none'; script-src {assetBase} 'wasm-unsafe-eval'; connect-src {assetBase}; worker-src 'none'";
            args.Response = environment.CreateWebResourceResponse(stream, 200, "OK", headers);
        };
    }
}
