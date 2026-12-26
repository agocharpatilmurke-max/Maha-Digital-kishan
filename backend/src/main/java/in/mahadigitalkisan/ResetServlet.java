package in.mahadigitalkisan;
import jakarta.servlet.annotation.*;
import jakarta.servlet.http.*;
import java.io.*;
import java.util.*;
import java.security.SecureRandom;
import org.mindrot.jbcrypt.BCrypt;
@WebServlet("/api/reset/*")
public class ResetServlet extends HttpServlet{
 protected void doPost(HttpServletRequest q,HttpServletResponse r)throws IOException{
  if(!Mail.configured()){Json.send(r,503,Map.of("error","Password reset is not available yet. Contact support."));return;}
  try(var c=Db.connect()){
   var in=Json.M.readTree(q.getInputStream());String email=in.path("email").asText().trim().toLowerCase();
   if("/request".equals(q.getPathInfo())){
    String code=String.format("%06d",new SecureRandom().nextInt(1_000_000));
    try(var p=c.prepareStatement("REPLACE INTO password_resets(user_id,code_hash,expires_at,tries) SELECT id,?,NOW()+INTERVAL 10 MINUTE,0 FROM users WHERE email=?")){
     p.setString(1,BCrypt.hashpw(code,BCrypt.gensalt()));p.setString(2,email);if(p.executeUpdate()>0)if(!Mail.send(email,"Password reset code","Your code is "+code+". It expires in 10 minutes."))log("reset mail failed");}
    Json.send(r,200,Map.of("message","If the email is registered, a code has been sent."));return;
   }
   String next=in.path("newPassword").asText();long id=0;
   try(var p=c.prepareStatement("UPDATE password_resets SET tries=tries+1 WHERE user_id=(SELECT id FROM users WHERE email=?)")){p.setString(1,email);p.executeUpdate();}
   try(var p=c.prepareStatement("SELECT p.user_id,p.code_hash FROM password_resets p JOIN users u ON u.id=p.user_id WHERE u.email=? AND p.expires_at>NOW() AND p.tries<=5")){
    p.setString(1,email);var x=p.executeQuery();if(x.next()&&BCrypt.checkpw(in.path("code").asText(),x.getString(2)))id=x.getLong(1);}
   if(id==0||next.length()<10){Json.send(r,400,Map.of("error","Wrong or expired code, or password under 10 characters"));return;}
   try(var p=c.prepareStatement("UPDATE users SET password_hash=? WHERE id=?")){p.setString(1,BCrypt.hashpw(next,BCrypt.gensalt(12)));p.setLong(2,id);p.executeUpdate();}
   try(var p=c.prepareStatement("DELETE FROM password_resets WHERE user_id=?")){p.setLong(1,id);p.executeUpdate();}
   Json.send(r,200,Map.of("message","Password changed. Sign in again."));
  }catch(Exception e){log("reset",e);Json.send(r,500,Map.of("error","Request failed"));}
 }
}
