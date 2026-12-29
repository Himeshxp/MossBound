package app.stompwood.game;
import android.app.Activity;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.content.*;
import android.net.Uri;
import android.widget.Toast;
import android.os.CancellationSignal;
import androidx.credentials.*;
import androidx.credentials.exceptions.*;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import org.json.JSONObject;
import java.io.*;
public final class GameActivity extends Activity {
  private WebView game;
  private CredentialManager credentials;
  private CancellationSignal pending;
  private void finishLogin(String token,String error){
    pending=null;
    if(isFinishing() || isDestroyed() || !HOME.equals(game.getUrl())) return;
    game.evaluateJavascript("window.stompwoodLoginResult?.("+JSONObject.quote(token)+","+JSONObject.quote(error)+")",null);
  }
  private void login(){
    if(pending!=null || isDestroyed() || !HOME.equals(game.getUrl())) return;
    pending=new CancellationSignal();
    try{
      // Google identifies this APK by package and signature. The token audience
      // must be the web client that the shared account endpoint verifies.
      GetSignInWithGoogleOption option=new GetSignInWithGoogleOption.Builder(getString(R.string.web_client_id)).build();
      GetCredentialRequest request=new GetCredentialRequest.Builder().addCredentialOption(option).build();
      credentials.getCredentialAsync(this,request,pending,this::runOnUiThread,
        new CredentialManagerCallback<GetCredentialResponse,GetCredentialException>(){
          public void onResult(GetCredentialResponse result){
            Credential c=result.getCredential();
            if(GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())){
              try{
                finishLogin(GoogleIdTokenCredential.createFrom(c.getData()).getIdToken(),"");
                return;
              }catch(Exception ignored){}
            }
            finishLogin("","failed");
          }
          public void onError(GetCredentialException e){
            finishLogin("",e instanceof GetCredentialCancellationException?"cancel":
              e instanceof NoCredentialException?"missing":"failed");
          }
        });
    }catch(Exception e){finishLogin("","failed");}
  }
  public final class GoogleLogin {
    @JavascriptInterface public void signIn(){runOnUiThread(GameActivity.this::login);}
    @JavascriptInterface public void signOut(){
      runOnUiThread(()->credentials.clearCredentialStateAsync(new ClearCredentialStateRequest(),null,
        GameActivity.this::runOnUiThread,new CredentialManagerCallback<Void,ClearCredentialException>(){
          public void onResult(Void unused){}
          public void onError(ClearCredentialException error){}
        }));
    }
  }
  private volatile boolean fullscreen=true;
  public final class DisplayControls {
    @JavascriptInterface public boolean isFullscreen(){return fullscreen;}
    @JavascriptInterface public void setFullscreen(boolean enabled){
      fullscreen=enabled;
      runOnUiThread(GameActivity.this::immersive);
    }
  }
  private static final String HOST="appassets.androidplatform.net";
  private static final String HOME="https://"+HOST+"/index.html";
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
    credentials=CredentialManager.create(this);
    game.addJavascriptInterface(new GoogleLogin(),"StompwoodLogin");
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
        if("https://stompwood.vercel.app/api/account".equals(uri.toString()) && !r.isForMainFrame()
            && ("POST".equals(r.getMethod())||"OPTIONS".equals(r.getMethod()))) return null;
        if(!HOST.equals(uri.getHost())||!"https".equals(uri.getScheme())||path==null||path.contains("..")||path.length()<2)
          return new WebResourceResponse("text/plain","UTF-8",null);
        String mime=path.endsWith(".png")?"image/png":path.endsWith(".js")?"application/javascript":path.endsWith(".html")?"text/html":path.endsWith(".wav")?"audio/wav":"audio/mpeg";
        try{return new WebResourceResponse(mime,(mime.startsWith("audio")||mime.startsWith("image"))?null:"UTF-8",getAssets().open(path.substring(1)));}
        catch(IOException e){return new WebResourceResponse("text/plain","UTF-8",null);}
      }
    });
    game.loadUrl(HOME);
  }
  public void onPause(){
    game.evaluateJavascript("window.dispatchEvent(new Event('blur'))",null);
    game.onPause();super.onPause();
  }
  public void onResume(){super.onResume();game.onResume();immersive();}
  public void onDestroy(){if(pending!=null)pending.cancel();game.destroy();super.onDestroy();}
}
