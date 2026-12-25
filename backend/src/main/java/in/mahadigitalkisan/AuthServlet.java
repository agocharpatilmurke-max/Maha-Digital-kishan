package in.mahadigitalkisan;
import jakarta.servlet.annotation.*;
import jakarta.servlet.http.*;
import java.io.*;
import java.sql.*;
import java.util.*;
import org.mindrot.jbcrypt.BCrypt;
@WebServlet("/api/auth/*")
public class AuthServlet extends HttpServlet {
 protected void doPost(HttpServletRequest q,HttpServletResponse r)throws IOException{
  String a=String.valueOf(q.getPathInfo());
  if(a.equals("/logout")){var s=q.getSession(false);if(s!=null)s.invalidate();Json.send(r,200,Map.of("ok",true));return;}
  try(Connection c=Db.connect()){
   var in=Json.M.readTree(q.getInputStream());
   if(a.equals("/login")){
    try(var p=c.prepareStatement("SELECT id,password_hash FROM users WHERE email=? AND disabled=FALSE")){
     p.setString(1,in.path("email").asText().trim().toLowerCase());var x=p.executeQuery();
     if(!x.next()||!BCrypt.checkpw(in.path("password").asText(),x.getString(2))){Json.send(r,401,Map.of("error","Wrong email or password"));return;}
     q.getSession(true);q.changeSessionId();q.getSession().setAttribute("userId",x.getLong(1));Store.audit(c,x.getLong(1),"LOGIN",null);
     Json.send(r,200,Map.of("ok",true));
    }
   }else if(a.equals("/password")){
    if(!Auth.requireUser(q,r))return;
    String next=in.path("newPassword").asText();
    try(var p=c.prepareStatement("SELECT password_hash FROM users WHERE id=?")){
     p.setLong(1,Auth.userId(q));var x=p.executeQuery();
     if(next.length()<10||!x.next()||!BCrypt.checkpw(in.path("oldPassword").asText(),x.getString(1))){Json.send(r,400,Map.of("error","Check old password; new one needs 10+ characters"));return;}
    }
    try(var p=c.prepareStatement("UPDATE users SET password_hash=? WHERE id=?")){p.setString(1,BCrypt.hashpw(next,BCrypt.gensalt(12)));p.setLong(2,Auth.userId(q));p.executeUpdate();}
    Store.audit(c,Auth.userId(q),"PASSWORD_CHANGED",null);
    Json.send(r,200,Map.of("ok",true));
   }else Json.send(r,404,Map.of("error","Not found"));
  }catch(Exception e){log("auth",e);Json.send(r,500,Map.of("error","Request failed"));}
 }
}
