package in.mahadigitalkisan;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.sql.*;
import java.util.Map;
import org.mindrot.jbcrypt.BCrypt;

@WebServlet("/api/register")
public class RegisterServlet extends HttpServlet {
 protected void doPost(HttpServletRequest req,HttpServletResponse res)throws IOException {
  req.setCharacterEncoding("UTF-8");
  try {
   var in=Json.M.readTree(req.getInputStream());
   String email=in.path("email").asText("").trim().toLowerCase();
   String password=in.path("password").asText("");
   String name=in.path("fullName").asText("").trim();
   if(!email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")||password.length()<10||name.length()<2){
    Json.send(res,400,Map.of("error","Enter a valid email, name and password of at least 10 characters"));return;
   }
   try(Connection c=Db.connect()){
    c.setAutoCommit(false);
    long uid;
    try(PreparedStatement p=c.prepareStatement("INSERT INTO users(email,password_hash) VALUES(?,?)",Statement.RETURN_GENERATED_KEYS)){
     p.setString(1,email);p.setString(2,BCrypt.hashpw(password,BCrypt.gensalt(12)));p.executeUpdate();
     try(ResultSet k=p.getGeneratedKeys()){k.next();uid=k.getLong(1);}
    }
    try(PreparedStatement p=c.prepareStatement("INSERT INTO farmer_profiles(user_id,full_name,guardian_name,mobile,village,taluka,district,consent_at) VALUES(?,?,?,?,?,?,?,NOW())")){
     p.setLong(1,uid);p.setString(2,name);p.setString(3,in.path("guardianName").asText(""));p.setString(4,in.path("mobile").asText(""));
     p.setString(5,in.path("village").asText(""));p.setString(6,in.path("taluka").asText(""));p.setString(7,in.path("district").asText(""));p.executeUpdate();
    }
    Store.audit(c,uid,"REGISTERED",null);c.commit(); HttpSession s=req.getSession(true);req.changeSessionId();s.setAttribute("userId",uid);
    Json.send(res,201,Map.of("ok",true,"message","Registration successful"));
   }
  } catch(SQLIntegrityConstraintViolationException e){Json.send(res,409,Map.of("error","This email is already registered"));}
    catch(Exception e){getServletContext().log("Registration failed",e);Json.send(res,500,Map.of("error","Registration could not be completed"));}
 }
}
