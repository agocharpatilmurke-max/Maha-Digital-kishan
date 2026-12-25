package in.mahadigitalkisan;
import jakarta.servlet.annotation.*;
import jakarta.servlet.http.*;
import java.io.*;
import java.sql.*;
import java.util.*;
@WebServlet("/api/support")
public class SupportServlet extends HttpServlet{
 protected void doPost(HttpServletRequest q,HttpServletResponse r)throws IOException{
  if(!Auth.requireUser(q,r))return;long u=Auth.userId(q);
  try(var c=Db.connect()){
   q.setCharacterEncoding("UTF-8");
   var in=Json.M.readTree(q.getInputStream());String kind=in.path("kind").asText(),m=in.path("message").asText("").trim();
   if(!Set.of("HELP","CORRECTION","REFUND","DELETE").contains(kind)||m.length()<5||m.length()>1000){Json.send(r,400,Map.of("error","Write 5 to 1000 characters"));return;}
   if(Store.rows(c,"SELECT id FROM support_tickets WHERE user_id=? AND status='OPEN'",u).size()>=5){Json.send(r,429,Map.of("error","Too many open requests"));return;}
   Store.run(c,"INSERT INTO support_tickets(user_id,kind,message) VALUES(?,?,?)",u,kind,m);Store.audit(c,u,"SUPPORT_"+kind,null);
   Json.send(r,201,Map.of("ok",true));
  }catch(Exception e){log("support",e);Json.send(r,500,Map.of("error","Could not send"));}
 }
}
