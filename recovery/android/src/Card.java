package app.afterglow.privacy;
import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.*;
import android.provider.OpenableColumns;
import java.io.*;
import java.util.UUID;
public final class Card extends ContentProvider {
  static final String AUTH="app.afterglow.privacy.card";
  private static byte[] bytes;private static Uri current;
  static synchronized void clear(){bytes=null;current=null;}
  static synchronized Uri publish(String file,byte[] b){
    bytes=b;Uri u=Uri.parse("content://"+AUTH+"/"+UUID.randomUUID()+"/"+file);current=u;
    new Handler(Looper.getMainLooper()).postDelayed(()->{synchronized(Card.class){if(u.equals(current))clear();}},300000L);
    return u;
  }
  private static synchronized byte[] lookup(Uri u){return u.equals(current)?bytes:null;}
  @Override public boolean onCreate(){return true;}
  @Override public String getType(Uri u){return lookup(u)==null?null:"image/png";}
  @Override public Cursor query(Uri u,String[] projection,String filter,String[] args,String order){
    byte[] b=lookup(u);if(b==null)return null;
    String[] cols=projection==null?new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE}:projection;
    MatrixCursor c=new MatrixCursor(cols);MatrixCursor.RowBuilder row=c.newRow();
    for(String col:cols){if(OpenableColumns.DISPLAY_NAME.equals(col))row.add(u.getLastPathSegment());
      else if(OpenableColumns.SIZE.equals(col))row.add(b.length);else row.add(null);}
    return c;
  }
  @Override public ParcelFileDescriptor openFile(Uri uri,String mode)throws FileNotFoundException{
    byte[] b=lookup(uri);if(!"r".equals(mode)||b==null)throw new FileNotFoundException();
    return openPipeHelper(uri,"image/png",null,b,(out,u,m,options,data)->{
      try(OutputStream stream=new ParcelFileDescriptor.AutoCloseOutputStream(out)){stream.write(data);}catch(IOException ignored){}
    });
  }
  public int delete(Uri u,String f,String[] a){throw new UnsupportedOperationException();}
  public int update(Uri u,ContentValues v,String f,String[] a){throw new UnsupportedOperationException();}
  public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
}
