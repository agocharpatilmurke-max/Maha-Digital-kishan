package in.mahadigitalkisan;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
public final class Auth {
  private Auth() {}
  public static Long userId(HttpServletRequest req) {
    HttpSession s=req.getSession(false); Object v=s==null?null:s.getAttribute("userId");
    return v instanceof Long ? (Long)v : null;
  }
  public static boolean requireUser(HttpServletRequest req,HttpServletResponse res) throws IOException {
    if(userId(req)!=null){
      try(var c=Db.connect()){
        if(Store.rows(c,"SELECT id FROM users WHERE id=? AND disabled=FALSE",userId(req)).isEmpty())req.getSession().invalidate();
      }catch(Exception e){throw new IOException("Session check failed",e);}
    }
    if(userId(req)==null){ Json.send(res,401,java.util.Map.of("error","Please sign in")); return false; }
    return true;
  }
}
