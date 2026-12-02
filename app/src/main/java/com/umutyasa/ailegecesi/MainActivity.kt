package com.umutyasa.ailegecesi

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.Manifest
import android.content.pm.PackageManager
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import java.io.File
import java.net.URL
import kotlin.concurrent.thread

/**
 * Uygulama kabuğu. Oyunların kendisi web kodudur:
 * - Önce GitHub Pages'teki güncel sürüm açılır (oyun güncellemeleri APK'sız gelir).
 * - İnternet yoksa APK içine gömülü kopya açılır.
 * - Kabuk güncellemesi, web tarafındaki güncelleme kartından AndroidApp.update() ile kurulur.
 */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private val remote = "https://umutyasa.github.io/aile-gecesi/"
    private val local = "https://appassets.androidplatform.net/assets/index.html"
    private var fellBack = false
    private var pendingMic: PermissionRequest? = null

    override fun onRequestPermissionsResult(code: Int, perms: Array<out String>, res: IntArray) {
        super.onRequestPermissionsResult(code, perms, res)
        val req = pendingMic ?: return
        pendingMic = null
        if (res.isNotEmpty() && res[0] == PackageManager.PERMISSION_GRANTED) req.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) else req.deny()
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        web = WebView(this).apply {
            setBackgroundColor(0xFF0F5132.toInt())
            overScrollMode = View.OVER_SCROLL_NEVER
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.textZoom = 100
            settings.cacheMode = android.webkit.WebSettings.LOAD_NO_CACHE
            addJavascriptInterface(Bridge(), "AndroidApp")
            webChromeClient = object : WebChromeClient() {
                // Sesli sohbet: sayfa mikrofon isteyince Android izni alınıp WebView'e verilir
                override fun onPermissionRequest(request: PermissionRequest) {
                    runOnUiThread {
                        if (request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) {
                            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                                request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                            } else {
                                pendingMic = request
                                requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 7)
                            }
                        } else request.deny()
                    }
                }
            }
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? =
                    loader.shouldInterceptRequest(r.url)

                override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                    val u = r.url.toString()
                    if (u.startsWith(remote) || u.startsWith("https://appassets.androidplatform.net")) return false
                    startActivity(Intent(Intent.ACTION_VIEW, r.url)); return true
                }

                override fun onReceivedError(v: WebView, r: WebResourceRequest, e: WebResourceError) {
                    if (r.isForMainFrame) fallback(v)
                }

                override fun onReceivedHttpError(v: WebView, r: WebResourceRequest, res: WebResourceResponse) {
                    if (r.isForMainFrame && res.statusCode >= 400) fallback(v)
                }
            }
        }
        setContentView(web)
        web.loadUrl(remote + query())
    }

    private fun fallback(v: WebView) { if (!fellBack) { fellBack = true; v.loadUrl(local + query()) } }

    private fun query(): String = intent?.data?.query?.let { "?$it" } ?: ""

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent); setIntent(intent)
        intent.data?.query?.let { web.loadUrl((if (fellBack) local else remote) + "?$it") }
    }

    @Deprecated("Geri tuşu")
    override fun onBackPressed() {
        web.evaluateJavascript("window.__back ? window.__back() : false") { handled ->
            if (handled != "true") { if (web.canGoBack()) web.goBack() else @Suppress("DEPRECATION") super.onBackPressed() }
        }
    }

    inner class Bridge {
        @JavascriptInterface fun version(): String = BuildConfig.VERSION_NAME
        @JavascriptInterface fun versionCode(): Int = BuildConfig.VERSION_CODE

        @JavascriptInterface fun update(url: String) {
            if (!url.startsWith("https://github.com/umutyasa/aile-gecesi/")) return
            if (!packageManager.canRequestPackageInstalls()) {
                runOnUiThread {
                    Toast.makeText(this@MainActivity, "Bu uygulamaya 'bilinmeyen uygulama yükleme' izni ver, sonra tekrar Güncelle'ye bas.", Toast.LENGTH_LONG).show()
                    startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")))
                }
                return
            }
            runOnUiThread { Toast.makeText(this@MainActivity, "Yeni sürüm indiriliyor…", Toast.LENGTH_SHORT).show() }
            thread {
                try {
                    val dir = File(cacheDir, "updates").apply { mkdirs() }
                    val out = File(dir, "update.apk")
                    URL(url).openStream().use { i -> out.outputStream().use { o -> i.copyTo(o) } }
                    val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.files", out)
                    startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
                } catch (e: Exception) {
                    runOnUiThread { Toast.makeText(this@MainActivity, "İndirme başarısız: internet bağlantını kontrol et.", Toast.LENGTH_LONG).show() }
                }
            }
        }
    }
}
