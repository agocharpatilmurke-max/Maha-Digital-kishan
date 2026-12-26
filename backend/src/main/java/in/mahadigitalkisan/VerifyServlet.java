package in.mahadigitalkisan;
import jakarta.servlet.annotation.*;
import jakarta.servlet.http.*;
import java.io.*;
import java.sql.*;
import java.util.*;
@WebServlet("/api/verify")
public class VerifyServlet extends HttpServlet {
 protected void doGet(HttpServletRequest q,HttpServletResponse r)throws IOException{
  try(Connection c=Db.connect()){
   String id=String.valueOf(q.getParameter("id"));
   var rows=Store.rows(c,"SELECT fc.card_type AS cardType,o.status AS pay,IF(fc.revoked_at IS NULL,'','yes') AS revoked,fc.created_at AS issued,CONCAT('MDK-',LPAD(fc.id,6,'0')) AS cardNo FROM farmer_cards fc JOIN card_orders o ON o.id=fc.order_id WHERE fc.public_card_id=?",id);
   if(rows.isEmpty()){Json.send(r,404,Map.of("status","NOT FOUND"));return;}
   var x=rows.get(0);String status=!x.get("revoked").equals("")?"REVOKED":x.get("pay").equals("SUCCESS")?"VALID SERVICE RECORD":"NOT VALID";
   Store.run(c,"INSERT INTO qr_verification_logs(public_card_id,result) VALUES(?,?)",id,status.equals("VALID SERVICE RECORD")?"VALID":status);
   Json.send(r,200,Map.of("cardType",x.get("cardType"),"cardNo",x.get("cardNo"),"status",status,"issued",x.get("issued"),"note","Private record. Not a government ID."));
  }catch(Exception e){log("verify",e);Json.send(r,500,Map.of("error","Verification failed"));}
 }
}
