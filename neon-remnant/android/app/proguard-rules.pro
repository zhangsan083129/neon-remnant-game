# Keep NeonAndroid WebView JavascriptInterface methods intact under R8 minification
-keepclassmembers class com.neonremnant.game.MainActivity$NeonAndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes *Annotation*
