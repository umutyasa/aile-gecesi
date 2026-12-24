package com.umutyasa.ailegecesi

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import android.window.OnBackInvokedDispatcher
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import java.io.File
import java.net.URL
import kotlin.concurrent.thread

/**
 * Uygulama kabuğu. Oyunların kendisi web kodudur:
 * - Önce yayındaki güncel sürüm açılır (oyun güncellemeleri APK'sız gelir).
 * - İnternet yoksa APK içine gömülü kopya açılır.
 * - Kabuğun kendisi, web tarafındaki güncelleme kartından AndroidApp.update() ile güncellenir.
 *
 * WebView yalnız kendi iki adresimizi açar; başka her bağlantı telefonun tarayıcısına gider.
 * Mikrofon ve AndroidApp köprüsü de bu yüzden yalnız kendi sayfamıza açıktır.
 */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private var yedekte = false
    private var bekleyenMikrofon: PermissionRequest? = null

    private fun bizim(u: Uri?): Boolean =
        u?.scheme == "https" && ((u.host == SITE && u.path.orEmpty().startsWith(YOL)) || u.host == GOMULU)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        web = webKur()
        val kok = FrameLayout(this).apply {
            setBackgroundColor(ZEMIN)
            addView(web, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        }
        setContentView(kok)
        kenarlar(kok)
        if (Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { geri() }
        }
        web.loadUrl("https://$SITE$YOL" + sorgu(intent))
    }

    /** Android 15+ sayfayı durum çubuğunun altına kadar çizer: içerik çubukların, çentiğin ve klavyenin dışında tutulur */
    private fun kenarlar(kok: View) {
        WindowCompat.getInsetsController(window, kok).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }
        if (Build.VERSION.SDK_INT < 35) return
        ViewCompat.setOnApplyWindowInsetsListener(kok) { v, ins ->
            val k = ins.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.setPadding(k.left, k.top, k.right, k.bottom)
            WindowInsetsCompat.CONSUMED
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun webKur(): WebView {
        val gomulu = WebViewAssetLoader.Builder()
            .addPathHandler(YEDEK, WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        return WebView(this).apply {
            setBackgroundColor(ZEMIN)
            overScrollMode = View.OVER_SCROLL_NEVER
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                mediaPlaybackRequiresUserGesture = false
                textZoom = 100
                allowFileAccess = false
                allowContentAccess = false
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            }
            addJavascriptInterface(Kopru(), "AndroidApp")
            webChromeClient = object : WebChromeClient() {
                // Sesli sohbet: mikrofon yalnız kendi sayfamıza ve yalnız ses için verilir
                override fun onPermissionRequest(istek: PermissionRequest) = runOnUiThread {
                    val ses = istek.resources.singleOrNull() == PermissionRequest.RESOURCE_AUDIO_CAPTURE
                    val adres = istek.origin
                    if (!ses || adres.scheme != "https" || adres.host !in setOf(SITE, GOMULU)) return@runOnUiThread istek.deny()
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                        istek.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                    } else {
                        bekleyenMikrofon = istek
                        requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 7)
                    }
                }
            }
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? =
                    gomulu.shouldInterceptRequest(r.url)

                override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                    if (bizim(r.url)) return false
                    disaridaAc(r.url)
                    return true
                }

                override fun onReceivedError(v: WebView, r: WebResourceRequest, e: WebResourceError) {
                    if (r.isForMainFrame) yedegeGec()
                }

                override fun onReceivedHttpError(v: WebView, r: WebResourceRequest, c: WebResourceResponse) {
                    if (r.isForMainFrame && c.statusCode >= 400) yedegeGec()
                }

                // Bellek azalınca sistem sayfayı kapatabilir: uygulama çökmesin, sayfa yeniden açılsın
                override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean {
                    recreate()
                    return true
                }
            }
        }
    }

    private fun yedegeGec() {
        if (yedekte) return
        yedekte = true
        web.loadUrl("https://$GOMULU${YEDEK}index.html" + sorgu(intent))
    }

    private fun disaridaAc(u: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, u))
        } catch (_: Exception) {
        }
    }

    private fun sorgu(i: Intent?): String = i?.data?.takeIf(::bizim)?.encodedQuery?.let { "?$it" }.orEmpty()

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val s = sorgu(intent)
        if (s.isNotEmpty()) web.loadUrl((if (yedekte) "https://$GOMULU${YEDEK}index.html" else "https://$SITE$YOL") + s)
    }

    override fun onRequestPermissionsResult(kod: Int, izinler: Array<out String>, sonuc: IntArray) {
        super.onRequestPermissionsResult(kod, izinler, sonuc)
        val istek = bekleyenMikrofon ?: return
        bekleyenMikrofon = null
        if (sonuc.firstOrNull() == PackageManager.PERMISSION_GRANTED) {
            istek.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
        } else {
            istek.deny()
        }
    }

    /** Geri tuşu önce oyuna sorulur (açık pencereyi kapatır ya da ana sayfaya alır); ana sayfadaysa uygulama arkaya geçer */
    private fun geri() {
        web.evaluateJavascript("window.__back ? window.__back() : false") { if (it != "true") moveTaskToBack(true) }
    }

    // Android 13 ve sonrası yukarıdaki OnBackInvokedCallback ile gelir; bu yalnız eski sürümler içindir
    @SuppressLint("GestureBackNavigation")
    @Deprecated("Android 13 öncesi için")
    @Suppress("OVERRIDE_DEPRECATION")
    override fun onBackPressed() = geri()

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    private fun bildir(yazi: String, uzun: Boolean = false) = runOnUiThread {
        Toast.makeText(this, yazi, if (uzun) Toast.LENGTH_LONG else Toast.LENGTH_SHORT).show()
    }

    /** Sayfanın çağırabildiği işlevler: window.AndroidApp */
    inner class Kopru {
        @JavascriptInterface fun version(): String = BuildConfig.VERSION_NAME

        @JavascriptInterface fun versionCode(): Int = BuildConfig.VERSION_CODE

        /** Oda daveti ve sorun bildirimi için telefonun paylaş penceresi */
        @JavascriptInterface fun share(metin: String) = runOnUiThread {
            val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, metin.take(8000))
            startActivity(Intent.createChooser(i, null))
        }

        /** Ekran yönü: "yatay", "dikey" ya da "serbest" */
        @JavascriptInterface fun orientation(yon: String) = runOnUiThread {
            requestedOrientation = when (yon) {
                "yatay" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                "dikey" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
                else -> ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
            }
        }

        /** Odadayken ekran kararmaz */
        @JavascriptInterface fun keepAwake(acik: Boolean) = runOnUiThread {
            if (acik) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }

        /** Yeni APK'yı indirir ve kurulum ekranını açar. İmzası farklı bir dosyayı Android kendisi reddeder. */
        @JavascriptInterface fun update(adres: String) {
            if (!adres.startsWith(INDIRME)) return
            if (Build.VERSION.SDK_INT >= 26 && !packageManager.canRequestPackageInstalls()) {
                bildir("Bu uygulamaya 'bilinmeyen uygulama yükleme' izni ver, sonra tekrar Güncelle'ye bas.", true)
                runOnUiThread { startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName"))) }
                return
            }
            bildir("Yeni sürüm indiriliyor…")
            thread {
                try {
                    val dosya = File(File(cacheDir, "updates").apply { mkdirs() }, "update.apk")
                    URL(adres).openStream().use { i -> dosya.outputStream().use { o -> i.copyTo(o) } }
                    val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.files", dosya)
                    startActivity(
                        Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK),
                    )
                } catch (_: Exception) {
                    bildir("İndirilemedi: internet bağlantını kontrol et.", true)
                }
            }
        }
    }

    private companion object {
        const val SITE = "umutyasa.github.io"
        const val YOL = BuildConfig.YOL
        const val GOMULU = "appassets.androidplatform.net"

        /** Gömülü kopyanın yolu: önizleme uygulaması internetsiz açılsa da canlı odalara karışmaz (bkz. config.js, ORTAM) */
        val YEDEK = if (YOL.endsWith("/onizleme/")) "/onizleme/" else "/assets/"
        const val INDIRME = "https://github.com/umutyasa/aile-gecesi/releases/download/"
        val ZEMIN = Color.rgb(0x0F, 0x51, 0x32)
    }
}
