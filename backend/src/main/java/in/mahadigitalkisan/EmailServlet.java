package in.mahadigitalkisan;
import jakarta.servlet.annotation.*;
import jakarta.servlet.http.*;
import java.io.*;
import java.security.SecureRandom;
import java.util.*;
import org.mindrot.jbcrypt.BCrypt;
@WebServlet("/api/email")
public class EmailServlet extends HttpServlet{
 protected void doPost(HttpServletRequest q,HttpServletResponse r)throws IOException{
  if(!Auth.requireUser(q,r))return;long u=Auth.userId(q);
  try(var c=Db.connect()){
   var in=Json.M.readTree(q.getInputStream());
   if(in.path("action").asText().equals("send")){
    if(!Mail.configured()){Json.send(r,503,Map.of("error","Email is not set up"));return;}
    String code=String.format("%06d",new SecureRandom().nextInt(1_000_000));
    Store.run(c,"REPLACE INTO email_codes(user_id,code_hash,expires_at,tries) VALUES(?,?,NOW()+INTERVAL 10 MINUTE,0)",u,BCrypt.hashpw(code,BCrypt.gensalt()));
    var email=(String)Store.rows(c,"SELECT email FROM users WHERE id=?",u).get(0).get("email");
    if(!Mail.send(email,"Verify your email","Your code is "+code+". It expires in 10 minutes.")){Json.send(r,502,Map.of("error","Could not send email"));return;}
    Json.send(r,200,Map.of("ok",true));return;
   }
   Store.run(c,"UPDATE email_codes SET tries=tries+1 WHERE user_id=?",u);
   var rows=Store.rows(c,"SELECT code_hash AS h FROM email_codes WHERE user_id=? AND expires_at>NOW() AND tries<=5",u);
   if(rows.isEmpty()||!BCrypt.checkpw(in.path("code").asText(),(String)rows.get(0).get("h"))){Json.send(r,400,Map.of("error","Wrong or expired code"));return;}
   Store.run(c,"UPDATE users SET email_verified_at=NOW() WHERE id=?",u);Store.run(c,"DELETE FROM email_codes WHERE user_id=?",u);
   Store.audit(c,u,"EMAIL_VERIFIED",null);Json.send(r,200,Map.of("ok",true));
  }catch(Exception e){log("email",e);Json.send(r,500,Map.of("error","Request failed"));}
 }
}
