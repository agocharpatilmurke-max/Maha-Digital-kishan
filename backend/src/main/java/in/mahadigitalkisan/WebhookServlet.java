package in.mahadigitalkisan;
import jakarta.servlet.annotation.*;
import jakarta.servlet.http.*;
import java.io.*;
import java.sql.*;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.security.MessageDigest;
@WebServlet("/api/webhook/razorpay")
public class WebhookServlet extends HttpServlet {
 protected void doPost(HttpServletRequest q,HttpServletResponse r)throws IOException{
  String secret=System.getenv("RAZORPAY_WEBHOOK_SECRET"),sig=q.getHeader("X-Razorpay-Signature");
  byte[] body=q.getInputStream().readNBytes(100_000);
  if(secret==null||secret.isBlank()||sig==null){r.sendError(403);return;}
  try{
   Mac m=Mac.getInstance("HmacSHA256");m.init(new SecretKeySpec(secret.getBytes("UTF-8"),"HmacSHA256"));
   if(!MessageDigest.isEqual(HexFormat.of().formatHex(m.doFinal(body)).getBytes(),sig.getBytes())){r.sendError(403);return;}
   var root=Json.M.readTree(body);var pay=root.path("payload").path("payment").path("entity");
   String ev=root.path("event").asText(),order=pay.path("order_id").asText(),payment=pay.path("id").asText();
   if(!Set.of("payment.captured","payment.failed","refund.processed").contains(ev)||order.isEmpty()){r.setStatus(200);return;}
   int amount=ev.equals("refund.processed")?root.path("payload").path("refund").path("entity").path("amount").asInt():pay.path("amount").asInt();
   String eventKey=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(body));
   try(Connection c=Db.connect()){
    c.setAutoCommit(false);
    if(Store.run(c,"INSERT IGNORE INTO payment_events(event_key,event_type,provider_order_id,provider_payment_id,amount_paise) VALUES(?,?,?,?,?)",eventKey,ev,order,payment,amount)==1
       &&amount==1800&&pay.path("currency").asText().equals("INR")){
     if(ev.equals("payment.captured")){
      if(Store.run(c,"UPDATE card_orders SET status='SUCCESS',verified_at=NOW(),provider_payment_id=? WHERE provider_order_id=? AND status='PENDING'",payment,order)==1){
       Store.run(c,"INSERT INTO farmer_cards(public_card_id,user_id,order_id,card_type,holder_name,guardian_name,village,taluka,district,photo_path) SELECT UUID(),o.user_id,o.id,o.card_type,p.full_name,p.guardian_name,p.village,p.taluka,p.district,p.photo_path FROM card_orders o JOIN farmer_profiles p ON p.user_id=o.user_id WHERE o.provider_order_id=?",order);
       Store.run(c,"INSERT INTO notifications(user_id,message) SELECT user_id,'पेमेंट मिळाले. तुमचे सेवा कार्ड तयार आहे.' FROM card_orders WHERE provider_order_id=?",order);
      }
     }else if(ev.equals("refund.processed")){
      if(Store.run(c,"UPDATE card_orders SET status='REFUNDED' WHERE provider_order_id=? AND provider_payment_id=? AND status='SUCCESS'",order,payment)==1)
       Store.run(c,"INSERT INTO notifications(user_id,message) SELECT user_id,'तुमचे ₹18 परत केले आहेत. कार्ड आता वैध नाही.' FROM card_orders WHERE provider_order_id=?",order);
     }
    }
    c.commit();
   }
   r.setStatus(200);
  }catch(Exception e){log("webhook",e);r.sendError(500);}
 }
}
