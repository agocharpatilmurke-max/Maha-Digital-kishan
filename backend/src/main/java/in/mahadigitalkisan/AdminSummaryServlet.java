package in.mahadigitalkisan;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.sql.*;
import java.util.Map;
@WebServlet("/api/admin/summary")
public class AdminSummaryServlet extends HttpServlet {
 protected void doGet(HttpServletRequest req,HttpServletResponse res)throws IOException {
  if(!Auth.requireUser(req,res))return;
  try(Connection c=Db.connect();PreparedStatement p=c.prepareStatement("SELECT role FROM users WHERE id=?")){
   p.setLong(1,Auth.userId(req));try(ResultSet r=p.executeQuery()){
    if(!r.next()||!"ADMIN".equals(r.getString(1))){Json.send(res,403,Map.of("error","Admin access required"));return;}
   }
   try(Statement s=c.createStatement();ResultSet r=s.executeQuery(
    "SELECT (SELECT COUNT(*) FROM farmer_profiles),(SELECT COUNT(*) FROM card_orders),(SELECT COUNT(*) FROM card_orders WHERE status='SUCCESS'),(SELECT COUNT(*) FROM card_orders WHERE status='PENDING')")){
    r.next();Json.send(res,200,Map.of("farmers",r.getLong(1),"orders",r.getLong(2),"successfulPayments",r.getLong(3),"pendingPayments",r.getLong(4)));
   }
  }catch(Exception e){getServletContext().log("Admin summary failed",e);Json.send(res,500,Map.of("error","Could not load summary"));}
 }
}
