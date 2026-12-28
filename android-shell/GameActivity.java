package app.stompwood.game;
import android.app.Activity;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.content.*;
import android.net.Uri;
import android.widget.Toast;
import java.io.*;
public final class GameActivity extends Activity {
  private WebView game;
  private volatile boolean fullscreen=true;
  public final class DisplayControls {
    @JavascriptInterface public boolean isFullscreen(){return fullscreen;}
    @JavascriptInterface public void setFullscreen(boolean enabled){
      fullscreen=enabled;
      runOnUiThread(GameActivity.this::immersive);
    }
  }
  private static final String HOST="appassets.androidplatform.net";
  private void immersive(){
    if(!fullscreen) getWindow().clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
    if(android.os.Build.VERSION.SDK_INT>=30){
      WindowInsetsController c=getWindow().getInsetsController();
      if(c!=null){
        c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        if(fullscreen) c.hide(WindowInsets.Type.systemBars());
        else c.show(WindowInsets.Type.systemBars());
      }
    }else getWindow().getDecorView().setSystemUiVisibility(fullscreen?5894:0);
  }
  public void onWindowFocusChanged(boolean focus){super.onWindowFocusChanged(focus);if(focus) immersive();}
  public void onCreate(Bundle state){
    super.onCreate(state);
    if(android.os.Build.VERSION.SDK_INT>=28){
      WindowManager.LayoutParams params=getWindow().getAttributes();
      params.layoutInDisplayCutoutMode=WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
      getWindow().setAttributes(params);
    }
    game=new WebView(this);
    game.setBackgroundColor(0xff103940); setContentView(game);
    immersive();
    WebSettings s=game.getSettings();
    s.setUseWideViewPort(true);
    game.addJavascriptInterface(new DisplayControls(),"StompwoodDisplay");
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setMediaPlaybackRequiresUserGesture(false);
    game.setWebChromeClient(new WebChromeClient());
    game.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest r){
        Uri u=r.getUrl();
        if("mailto".equals(u.getScheme()) && r.hasGesture()){
          try{startActivity(new Intent(Intent.ACTION_SENDTO,u));}
          catch(ActivityNotFoundException e){Toast.makeText(GameActivity.this,"No email app installed",Toast.LENGTH_SHORT).show();}
        }
        return true;
      }
      @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest r){
        Uri uri=r.getUrl();
        String path=uri.getPath();
        if(!HOST.equals(uri.getHost())||!"https".equals(uri.getScheme())||path==null||path.contains("..")) return null;
        String mime=path.endsWith(".png")?"image/png":path.endsWith(".js")?"application/javascript":path.endsWith(".html")?"text/html":path.endsWith(".wav")?"audio/wav":"audio/mpeg";
        try{return new WebResourceResponse(mime,(mime.startsWith("audio")||mime.startsWith("image"))?null:"UTF-8",getAssets().open(path.substring(1)));}
        catch(IOException e){return null;}
      }
    });
    game.loadUrl("https://"+HOST+"/index.html");
  }
  public void onPause(){
    game.evaluateJavascript("window.dispatchEvent(new Event('blur'))",null);
    game.onPause();super.onPause();
  }
  public void onResume(){super.onResume();game.onResume();immersive();}
  public void onDestroy(){game.destroy();super.onDestroy();}
}
