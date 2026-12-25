package app.afterglow.privacy;
import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.CalendarContract;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import android.util.Base64;
import java.io.*;
import java.util.*;

public final class Main extends Activity {
  static final String HOME="file:///android_asset/index.html";
  WebView web;
  ValueCallback<Uri[]> selection;
  volatile byte[] pending;
  final Local local=new Local();
  volatile boolean closed;
  @Override public void onCreate(Bundle state){
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
    WebView.setWebContentsDebuggingEnabled(false);
    web=new WebView(this);
    web.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
    web.setOnApplyWindowInsetsListener((v,i)->{
      if(Build.VERSION.SDK_INT>=35){
        android.graphics.Insets a=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
        v.setPadding(a.left,a.top,a.right,a.bottom);
      }
      return i;
    });
    setContentView(web);
    WebSettings s=web.getSettings();
    s.setJavaScriptEnabled(true);s.setBlockNetworkLoads(true);
    s.setAllowFileAccess(false);s.setAllowFileAccessFromFileURLs(false);
    s.setAllowUniversalAccessFromFileURLs(false);s.setAllowContentAccess(false);
    s.setDomStorageEnabled(false);s.setDatabaseEnabled(false);s.setGeolocationEnabled(false);
    s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(false);
    s.setCacheMode(WebSettings.LOAD_NO_CACHE);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    CookieManager.getInstance().setAcceptCookie(false);
    web.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){
        return !r.isForMainFrame()||!HOME.equals(r.getUrl().toString());
      }
      @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
        if(r.isForMainFrame()&&HOME.equals(r.getUrl().toString()))return null;
        return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
      }
      @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){
        recover(view);return true;
      }
    });
    web.setWebChromeClient(new WebChromeClient(){
      @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams params){
        if(selection!=null)selection.onReceiveValue(null);
        selection=cb;
        Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
          .putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true).putExtra(Intent.EXTRA_LOCAL_ONLY,true);
        try{startActivityForResult(i,1);}catch(Exception e){selection=null;cb.onReceiveValue(null);message("No Android document picker available.");}
        return true;
      }
    });
    web.addJavascriptInterface(local,"AndroidLocal");
    web.loadUrl(HOME);
  }
  // A terminated renderer cannot be reused or queried. Drop the session first.
  void recover(WebView view){
    if(closed||view!=web)return;
    closed=true;
    local.clear();
    selection=null;
    ((ViewGroup)view.getParent()).removeView(view);
    web=null;
    view.destroy();
    new AlertDialog.Builder(this)
      .setTitle("Afterglow could not continue")
      .setMessage("Android WebView stopped. This session has closed. You can retry or save a clean offline web app and open it in a browser. The HTML contains no imported data. Files you already saved or shared remain separate. Choose a local folder. Browser screenshots and downloads may be visible to other people.")
      .setCancelable(false)
      .setPositiveButton("Save offline HTML",(dialog,which)->saveOfflineCopy())
      .setNeutralButton("Retry",(dialog,which)->recreate())
      .setNegativeButton("Close",(dialog,which)->finish()).show();
  }
  void saveOfflineCopy(){
    try{
      startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
        .addCategory(Intent.CATEGORY_OPENABLE).setType("text/html")
        .putExtra(Intent.EXTRA_TITLE,"Afterglow-2.1.2.html")
        .putExtra(Intent.EXTRA_LOCAL_ONLY,true),3);
    }catch(Exception err){endRecovery("No document picker available. Retry later.");}
  }
  void endRecovery(String text){
    runOnUiThread(()->{
      if(isFinishing()||isDestroyed())return;
      new AlertDialog.Builder(this).setTitle("Offline copy").setMessage(text)
        .setPositiveButton("Close",(d,i)->finish())
        .setNegativeButton("Retry app",(d,i)->recreate()).setOnCancelListener(d->finish()).show();
    });
  }
  void message(String msg){runOnUiThread(()->{if(!closed)Toast.makeText(this,msg,Toast.LENGTH_LONG).show();});}
  boolean valid(Uri u){return u!=null&&"content".equals(u.getScheme())&&!Card.AUTH.equals(u.getAuthority());}
  @Override protected void onActivityResult(int request,int result,Intent data){
    super.onActivityResult(request,result,data);
    if(result!=RESULT_OK)data=null;
    if(request==3&&closed){
      if(data==null||!valid(data.getData())){endRecovery("No copy was saved.");return;}
      Uri destination=data.getData();
      new Thread(()->{
        try(InputStream in=getAssets().open("Afterglow.html");
            OutputStream out=getContentResolver().openOutputStream(destination,"wt")){
          if(out==null)throw new IOException();
          byte[] buffer=new byte[8192];int n;
          while((n=in.read(buffer))!=-1)out.write(buffer,0,n);
          out.flush();
        }catch(Exception e){endRecovery("Could not save the copy. Check your local storage.");return;}
        endRecovery("Open the saved HTML in a browser that supports local files. Try the demo before selecting an export.");
      }).start();
      return;
    }
    if(closed)return;
    if(request==1&&selection!=null){
      LinkedHashSet<Uri> list=new LinkedHashSet<>();
      if(data!=null){
        if(valid(data.getData()))list.add(data.getData());
        ClipData clips=data.getClipData();
        if(clips!=null)for(int i=0;i<clips.getItemCount();i++){
          Uri u=clips.getItemAt(i).getUri();if(valid(u))list.add(u);
        }
      }
      ValueCallback<Uri[]> cb=selection;selection=null;
      cb.onReceiveValue(list.isEmpty()?null:list.toArray(new Uri[0]));
    }else if(request==2){
      byte[] bytes=pending;pending=null;
      if(data==null||bytes==null||!valid(data.getData()))return;
      Uri target=data.getData();
      new Thread(()->{
        try(OutputStream out=getContentResolver().openOutputStream(target,"wt")){
          if(out==null)throw new IOException();out.write(bytes);out.flush();
        }catch(Exception e){message("Save failed. Choose a local writable folder.");return;}
        message("Saved to the selected folder.");
      }).start();
    }
  }
  public final class Local {
    private byte[] buf;
    private int offset;
    private String name;
    private boolean sending;
    @JavascriptInterface public synchronized boolean begin(String file,int length,boolean share){
      if(closed||pending!=null||file==null||length<1||length>32*1024*1024)return false;
      boolean image=file.matches("Afterglow-(0[1-9]|1[0-2])\\.png");
      if(!image&&(share||!("Afterglow.zip".equals(file)||"Reminder.ics".equals(file))))return false;
      buf=new byte[length];offset=0;name=file;sending=share;return true;
    }
    @JavascriptInterface public synchronized boolean chunk(String chars){
      if(buf==null||chars==null||chars.length()>65536)return false;
      try{
        byte[] piece=Base64.decode(chars,Base64.NO_WRAP);
        if(offset+piece.length>buf.length)return false;
        System.arraycopy(piece,0,buf,offset,piece.length);offset+=piece.length;return true;
      }catch(IllegalArgumentException e){buf=null;return false;}
    }
    @JavascriptInterface public synchronized boolean finishTransfer(){
      if(buf==null||offset!=buf.length||closed)return false;
      final byte[] bytes=buf;buf=null;
      final String file=name;final boolean share=sending;
      runOnUiThread(()->{
        if(closed)return;
        try{
          if(share){
            Uri uri=Card.publish(file,bytes);
            Intent i=new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM,uri)
              .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("Afterglow card",uri));
            startActivity(Intent.createChooser(i,"Share this card"));
          }else{
            pending=bytes;
            String mime=file.endsWith(".png")?"image/png":file.endsWith(".zip")?"application/zip":"text/calendar";
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
              .setType(mime).putExtra(Intent.EXTRA_TITLE,file).putExtra(Intent.EXTRA_LOCAL_ONLY,true),2);
          }
        }catch(Exception e){pending=null;Card.clear();message("No compatible app. Try another local destination.");}
      });
      return true;
    }
    @JavascriptInterface public synchronized void clear(){buf=null;pending=null;Card.clear();}
    @JavascriptInterface public void calendar(){
      runOnUiThread(()->{
        Calendar cal=Calendar.getInstance();cal.add(Calendar.DATE,1);long t=cal.getTimeInMillis();
        try{startActivity(new Intent(Intent.ACTION_INSERT).setData(CalendarContract.Events.CONTENT_URI)
          .putExtra(CalendarContract.Events.TITLE,"Download Instagram export")
          .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME,t).putExtra(CalendarContract.EXTRA_EVENT_END_TIME,t+900000L));}
        catch(Exception e){message("No calendar app available. Save the ICS reminder instead.");}
      });
    }
  }
  @Override public void onBackPressed(){
    if(web==null){finish();return;}
    web.evaluateJavascript("(function(){if(document.getElementById('privacyCenter').open){document.getElementById('privacyCenter').close();return true}if(document.getElementById('explore').open){document.getElementById('explore').close();return true}if(!document.getElementById('viewer').hidden){closeStory();return true}if(!document.getElementById('pack').hidden){configure();return true}if(!document.getElementById('setup').hidden||working){wipe();return true}return false})()",r->{if(!"true".equals(r))finish();});
  }
  @Override protected void onPause(){if(web!=null)web.onPause();super.onPause();}
  @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
  @Override protected void onDestroy(){
    closed=true;local.clear();if(selection!=null)selection.onReceiveValue(null);
    if(web==null){super.onDestroy();return;}
    web.removeJavascriptInterface("AndroidLocal");web.stopLoading();
    ((ViewGroup)web.getParent()).removeView(web);web.destroy();super.onDestroy();
  }
}
