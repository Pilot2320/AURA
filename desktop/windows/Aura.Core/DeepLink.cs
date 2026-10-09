namespace Aura.Core;

public static class DeepLink
{
    public static Uri? Resolve(Uri url, Uri serverBase)
    {
        var scheme = url.Scheme.ToLowerInvariant();
        if (scheme == "aura")
        {
            var path = AuraPath(url);
            return Join(serverBase, path, url.Query);
        }
        if (scheme is "http" or "https")
        {
            if (!IsInternalHost(url.Host, serverBase)) return null;
            return url;
        }
        return null;
    }

    public static bool IsInternal(Uri url, Uri serverBase) => Resolve(url, serverBase) is not null;

    private static string AuraPath(Uri url)
    {
        var host = url.Host;
        var path = url.AbsolutePath;
        if (string.IsNullOrEmpty(host)) return string.IsNullOrEmpty(path) ? "/" : path;
        if (string.IsNullOrEmpty(path) || path == "/") return "/" + host;
        return "/" + host + (path.StartsWith('/') ? path : "/" + path);
    }

    private static bool IsInternalHost(string host, Uri server)
    {
        host = host.ToLowerInvariant();
        var serverHost = server.Host.ToLowerInvariant();
        return host == serverHost || host is "auraoff.space" or "www.auraoff.space";
    }

    private static Uri? Join(Uri server, string path, string query)
    {
        var builder = new UriBuilder(server)
        {
            Path = string.IsNullOrEmpty(path) ? "/" : path,
            Query = query.TrimStart('?'),
            Fragment = "",
        };
        return builder.Uri;
    }
}
