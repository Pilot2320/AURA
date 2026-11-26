package space.auraoff.android

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

private const val HOME_URL = "https://auraoff.space/"
private const val WEB_STATE = "webState"
private const val FAILED_URL = "failedUrl"
private val BACKGROUND = 0xff100f18.toInt()

private val mediaPermissions = mapOf(
    PermissionRequest.RESOURCE_VIDEO_CAPTURE to Manifest.permission.CAMERA,
    PermissionRequest.RESOURCE_AUDIO_CAPTURE to Manifest.permission.RECORD_AUDIO,
)

class MainActivity : ComponentActivity() {
    private lateinit var webView: WebView
    private lateinit var progress: ProgressBar
    private lateinit var errorView: View
    private var failedUrl: String? = null
    private var mediaRequest: PermissionRequest? = null
    private var askingForMedia = false
    private var fileCallback: ValueCallback<Array<Uri>>? = null

    private val askForMedia = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions(),
    ) {
        askingForMedia = false
        val request = mediaRequest ?: return@registerForActivityResult
        mediaRequest = null
        finishMediaRequest(request)
    }

    private val chooseFile = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult(),
    ) { result ->
        val callback = fileCallback ?: return@registerForActivityResult
        fileCallback = null
        val files = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        val readableFiles = files?.filter { uri ->
            uri.scheme == "content" && checkUriPermission(
                uri, android.os.Process.myPid(), android.os.Process.myUid(),
                Intent.FLAG_GRANT_READ_URI_PERMISSION,
            ) == PackageManager.PERMISSION_GRANTED
        }
        callback.onReceiveValue(readableFiles?.takeIf { it.isNotEmpty() }?.toTypedArray())
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(BACKGROUND),
            navigationBarStyle = SystemBarStyle.dark(BACKGROUND),
        )

        val root = FrameLayout(this).apply { setBackgroundColor(BACKGROUND) }
        webView = WebView(this)
        progress = ProgressBar(this)
        errorView = createErrorView()
        root.addView(webView, FrameLayout.LayoutParams(-1, -1))
        root.addView(progress, FrameLayout.LayoutParams(-2, -2, Gravity.CENTER))
        root.addView(errorView, FrameLayout.LayoutParams(-1, -1))
        setContentView(root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val safeArea = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime(),
            )
            view.setPadding(safeArea.left, safeArea.top, safeArea.right, safeArea.bottom)
            WindowInsetsCompat.CONSUMED
        }

        configureWebView()
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) webView.goBack() else finish()
            }
        })

        val state = savedInstanceState?.getBundle(WEB_STATE)
        if (state == null || webView.restoreState(state) == null) webView.loadUrl(HOME_URL)
        savedInstanceState?.getString(FAILED_URL)?.let(::showLoadError)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        outState.putBundle(WEB_STATE, Bundle().also { webView.saveState(it) })
        outState.putString(FAILED_URL, failedUrl)
        super.onSaveInstanceState(outState)
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
    }

    override fun onDestroy() {
        mediaRequest?.deny()
        mediaRequest = null
        fileCallback?.onReceiveValue(null)
        fileCallback = null
        (webView.parent as? FrameLayout)?.removeView(webView)
        webView.destroy()
        super.onDestroy()
    }

    private fun configureWebView() {
        webView.setBackgroundColor(BACKGROUND)
        webView.settings.apply {
            // The same-origin AURA frontend needs JS, cookies and DOM storage.
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            userAgentString += " AURAAndroid/1"
        }
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (!request.isForMainFrame || isAuraOrigin(request.url)) return false
                if (request.hasGesture()) openExternal(request.url)
                return true
            }

            override fun onPageStarted(view: WebView, url: String, favicon: android.graphics.Bitmap?) {
                mediaRequest?.deny()
                mediaRequest = null
                failedUrl = null
                errorView.visibility = View.GONE
                progress.visibility = View.VISIBLE
                view.alpha = 0f
            }

            override fun onPageCommitVisible(view: WebView, url: String) {
                if (failedUrl != null) return
                progress.visibility = View.GONE
                view.alpha = 1f
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) showLoadError(request.url.toString())
            }

            override fun onReceivedHttpError(
                view: WebView, request: WebResourceRequest, response: WebResourceResponse,
            ) {
                if (request.isForMainFrame && response.statusCode >= 400) {
                    showLoadError(request.url.toString())
                }
            }
        }
        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                if (askingForMedia || !canRequestMedia(request)) {
                    request.deny()
                    return
                }
                val missing = request.resources.mapNotNull(mediaPermissions::get)
                    .filterNot(::hasPermission)
                if (missing.isEmpty()) {
                    finishMediaRequest(request)
                    return
                }
                askingForMedia = true
                mediaRequest = request
                askForMedia.launch(missing.toTypedArray())
            }

            override fun onPermissionRequestCanceled(request: PermissionRequest) {
                if (mediaRequest === request) mediaRequest = null
            }

            override fun onShowFileChooser(
                view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams,
            ): Boolean {
                if (fileCallback != null || !isAuraOrigin(view.url?.let(Uri::parse)) ||
                    params.mode == FileChooserParams.MODE_SAVE
                ) {
                    callback.onReceiveValue(null)
                    return true
                }
                fileCallback = callback
                try {
                    chooseFile.launch(params.createIntent())
                } catch (_: ActivityNotFoundException) {
                    fileCallback = null
                    callback.onReceiveValue(null)
                }
                return true
            }
        }
        webView.setDownloadListener { url, _, _, _, _ -> openExternal(Uri.parse(url)) }
    }

    private fun isAuraOrigin(uri: Uri?): Boolean =
        uri?.scheme == "https" && uri.host == "auraoff.space" &&
            uri.userInfo == null && (uri.port == -1 || uri.port == 443)

    private fun canRequestMedia(request: PermissionRequest): Boolean =
        isAuraOrigin(request.origin) && isAuraOrigin(webView.url?.let(Uri::parse)) &&
            request.resources.any(mediaPermissions::containsKey)

    private fun hasPermission(permission: String): Boolean =
        ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED

    private fun finishMediaRequest(request: PermissionRequest) {
        val granted = request.resources.filter { resource ->
            mediaPermissions[resource]?.let(::hasPermission) == true
        }
        if (canRequestMedia(request) && granted.isNotEmpty()) request.grant(granted.toTypedArray())
        else request.deny()
    }

    private fun openExternal(uri: Uri) {
        if (uri.scheme != "https" && uri.scheme != "mailto") return
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE))
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, R.string.external_app_missing, Toast.LENGTH_SHORT).show()
        }
    }

    private fun showLoadError(url: String) {
        failedUrl = url.takeIf { isAuraOrigin(Uri.parse(it)) } ?: HOME_URL
        webView.alpha = 0f
        progress.visibility = View.GONE
        errorView.visibility = View.VISIBLE
    }

    private fun createErrorView(): View = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        visibility = View.GONE
        addView(TextView(context).apply {
            setText(R.string.load_failed)
            textSize = 18f
        })
        addView(Button(context).apply {
            setText(R.string.retry)
            setOnClickListener {
                val url = failedUrl ?: HOME_URL
                failedUrl = null
                errorView.visibility = View.GONE
                progress.visibility = View.VISIBLE
                webView.loadUrl(url)
            }
        })
    }
}
