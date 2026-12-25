package in.mahadigitalkisan;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.sql.*;
@WebServlet("/api/cards/*")
public class CardDownloadServlet extends HttpServlet {
 protected void doGet(HttpServletRequest req,HttpServletResponse res)throws IOException {
  if(!Auth.requireUser(req,res))return;
  String cardId=req.getPathInfo()==null?"":req.getPathInfo().replace("/","").replace("download","");
  try(Connection c=Db.connect();PreparedStatement p=c.prepareStatement(
   "SELECT fc.id,fc.pdf_path FROM farmer_cards fc JOIN card_orders o ON o.id=fc.order_id WHERE fc.public_card_id=? AND fc.user_id=? AND o.status='SUCCESS' AND o.verified_at IS NOT NULL AND fc.revoked_at IS NULL")){
   p.setString(1,cardId);p.setLong(2,Auth.userId(req));
   try(ResultSet r=p.executeQuery()){
    if(!r.next()){res.sendError(403,"Card download is locked until provider-verified payment success.");return;}
    try(PreparedStatement log=c.prepareStatement("INSERT INTO download_records(card_id,user_id) VALUES(?,?)")){
     log.setLong(1,r.getLong(1));log.setLong(2,Auth.userId(req));log.executeUpdate();
    }
    CardPdf.write(c,cardId,res);
   }
  }catch(Exception e){getServletContext().log("Card download failed",e);res.sendError(500);}
 }
}
