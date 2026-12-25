package in.mahadigitalkisan;
import jakarta.servlet.annotation.*;
import jakarta.servlet.http.*;
import java.io.*;
import java.nio.file.*;
import java.util.*;
@WebServlet("/api/documents")
@MultipartConfig(maxFileSize=5_242_880,maxRequestSize=6_000_000)
public class UploadServlet extends HttpServlet {
 protected void doGet(HttpServletRequest q,HttpServletResponse r)throws IOException{
  if(!Auth.requireUser(q,r))return;
  try(var c=Db.connect()){
   var rows=Store.rows(c,"SELECT stored_path AS path,mime_type AS type FROM documents WHERE id=? AND user_id=?",q.getParameter("id"),Auth.userId(q));
   if(rows.isEmpty()){r.sendError(404);return;}
   String type=(String)rows.get(0).get("type");
   byte[] d=Vault.open(Files.readAllBytes(Path.of((String)rows.get(0).get("path"))));
   r.setContentType(type);r.setHeader("Content-Disposition","attachment; filename=document."+(type.endsWith("pdf")?"pdf":type.endsWith("png")?"png":"jpg"));
   r.getOutputStream().write(d);
  }catch(Exception e){log("document",e);r.sendError(500);}
 }
 protected void doPost(HttpServletRequest q,HttpServletResponse r)throws IOException{
  if(!Auth.requireUser(q,r))return;
  try{
   var part=q.getPart("file");
   if(part==null){Json.send(r,400,Map.of("error","Choose a file"));return;}
   byte[] b=part.getInputStream().readAllBytes();
   String h=b.length<4?"":HexFormat.of().formatHex(b,0,4);
   String type=h.equals("25504446")?"application/pdf":h.startsWith("ffd8ff")?"image/jpeg":h.equals("89504e47")?"image/png":null;
   if(type==null){Json.send(r,400,Map.of("error","Only PDF, JPG or PNG"));return;}
   Path dir=Path.of(System.getenv().getOrDefault("MDK_UPLOAD_DIR","/var/lib/maha-digital-kisan/uploads"));
   Files.createDirectories(dir);Path f=dir.resolve(UUID.randomUUID().toString());if("true".equals(System.getenv("MDK_CLAMSCAN"))){
    Path t=Files.createTempFile("scan",null);
    try{Files.write(t,b);if(new ProcessBuilder("clamscan",t.toString()).inheritIO().start().waitFor()!=0){Json.send(r,400,Map.of("error","File failed the virus scan"));return;}}finally{Files.delete(t);}
   }
   String sha=HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(b));
   boolean photo="1".equals(q.getParameter("photo"))&&!type.endsWith("pdf");
   try(var c=Db.connect()){
    var same=Store.rows(c,"SELECT stored_path AS path FROM documents WHERE user_id=? AND sha256=?",Auth.userId(q),sha);
    if(!same.isEmpty()){
     if(photo){Store.run(c,"UPDATE farmer_profiles SET photo_path=? WHERE user_id=?",same.get(0).get("path"),Auth.userId(q));Json.send(r,200,Map.of("ok",true));}
     else Json.send(r,409,Map.of("error","This file is already saved"));
     return;
    }
   }
   Files.write(f,Vault.seal(b));
   if(photo)try(var c=Db.connect();var p=c.prepareStatement("UPDATE farmer_profiles SET photo_path=? WHERE user_id=?")){p.setString(1,f.toString());p.setLong(2,Auth.userId(q));p.executeUpdate();}
   try(var c=Db.connect();var p=c.prepareStatement("INSERT INTO documents(user_id,original_filename,stored_path,mime_type,sha256) VALUES(?,?,?,?,?)")){
    String n=String.valueOf(part.getSubmittedFileName());
    p.setLong(1,Auth.userId(q));p.setString(2,n.substring(0,Math.min(n.length(),200)));p.setString(3,f.toString());p.setString(4,type);p.setString(5,sha);p.executeUpdate();Store.audit(c,Auth.userId(q),"DOCUMENT_SAVED",null);
   }
   Json.send(r,201,Map.of("ok",true));
  }catch(IllegalStateException e){Json.send(r,413,Map.of("error","Maximum size is 5 MB"));}
   catch(Exception e){log("upload",e);Json.send(r,500,Map.of("error","Upload failed"));}
 }
}
