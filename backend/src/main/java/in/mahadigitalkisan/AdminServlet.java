package in.mahadigitalkisan;
import jakarta.servlet.annotation.*;
import jakarta.servlet.http.*;
import java.io.*;
import java.sql.*;
import java.util.*;
@WebServlet(urlPatterns={"/api/admin/data","/api/admin/action"})
public class AdminServlet extends HttpServlet{
 private boolean admin(HttpServletRequest q,HttpServletResponse r,Connection c)throws Exception{
  if(Store.rows(c,"SELECT id FROM users WHERE id=? AND role='ADMIN'",Auth.userId(q)).isEmpty()){Json.send(r,403,Map.of("error","Admin access required"));return false;}
  return true;
 }
 protected void doGet(HttpServletRequest q,HttpServletResponse r)throws IOException{
  if(!Auth.requireUser(q,r))return;
  try(var c=Db.connect()){
   if(!admin(q,r,c))return;
   Json.send(r,200,Map.of(
    "stats",Store.rows(c,"SELECT (SELECT COUNT(*) FROM users) AS users,(SELECT COUNT(*) FROM farmer_profiles) AS farmers,(SELECT COUNT(*) FROM card_orders) AS orders,(SELECT COUNT(*) FROM card_orders WHERE status='SUCCESS') AS paid,(SELECT COUNT(*) FROM card_orders WHERE status='PENDING') AS pending,(SELECT COUNT(*) FROM payment_events WHERE event_type='payment.failed') AS failedPayments,(SELECT COALESCE(SUM(amount_paise),0)/100 FROM card_orders WHERE status='SUCCESS') AS amountRupees,(SELECT COUNT(*) FROM download_records) AS downloads,(SELECT COUNT(*) FROM documents) AS scans").get(0),
    "users",Store.rows(c,"SELECT u.id,u.email,p.full_name AS name,u.role,IF(u.disabled,'DISABLED','ACTIVE') AS status FROM users u LEFT JOIN farmer_profiles p ON p.user_id=u.id ORDER BY u.id DESC LIMIT 50"),
    "cards",Store.rows(c,"SELECT public_card_id AS id,holder_name AS name,card_type AS type,IF(revoked_at IS NULL,'ACTIVE','REVOKED') AS status FROM farmer_cards ORDER BY id DESC LIMIT 50"),
    "payments",Store.rows(c,"SELECT event_type AS event,provider_order_id AS orderRef,provider_payment_id AS paymentRef,amount_paise/100 AS rupees,created_at AS created FROM payment_events ORDER BY id DESC LIMIT 50"),
    "tickets",Store.rows(c,"SELECT t.id,u.email,t.kind,t.message,t.reply,t.status FROM support_tickets t JOIN users u ON u.id=t.user_id ORDER BY t.status,t.id DESC LIMIT 50"),
    "audit",Store.rows(c,"SELECT actor_user_id AS user,event_type AS event,entity_id AS entity,created_at AS created FROM audit_logs ORDER BY id DESC LIMIT 50")));
  }catch(Exception e){log("admin",e);Json.send(r,500,Map.of("error","Could not load"));}
 }
 protected void doPost(HttpServletRequest q,HttpServletResponse r)throws IOException{
  if(!Auth.requireUser(q,r))return;
  try(var c=Db.connect()){
   if(!admin(q,r,c))return;q.setCharacterEncoding("UTF-8");
   var in=Json.M.readTree(q.getInputStream());String a=in.path("action").asText(),id=in.path("id").asText(),text=in.path("text").asText("").trim();
   int n=switch(a){
    case "revoke"->Store.run(c,"UPDATE farmer_cards SET revoked_at=NOW() WHERE public_card_id=? AND revoked_at IS NULL",id);
    case "restore"->Store.run(c,"UPDATE farmer_cards SET revoked_at=NULL WHERE public_card_id=?",id);
    case "reissue"->Store.run(c,"UPDATE farmer_cards c JOIN farmer_profiles p ON p.user_id=c.user_id SET c.holder_name=p.full_name,c.guardian_name=p.guardian_name,c.village=p.village,c.taluka=p.taluka,c.district=p.district,c.photo_path=p.photo_path WHERE c.public_card_id=?",id);
    case "disable"->Store.run(c,"UPDATE users SET disabled=TRUE WHERE id=? AND role<>'ADMIN'",id);
    case "enable"->Store.run(c,"UPDATE users SET disabled=FALSE WHERE id=?",id);
    case "reply"->text.isEmpty()||text.length()>1000?0:Store.run(c,"UPDATE support_tickets SET reply=?,status='CLOSED' WHERE id=?",text,id);
    default->0;
   };
   if(n==0){Json.send(r,400,Map.of("error","Nothing changed"));return;}
   if(a.equals("reply"))Store.run(c,"INSERT INTO notifications(user_id,message) SELECT user_id,'तुमच्या मदत विनंतीला उत्तर आले आहे.' FROM support_tickets WHERE id=?",id);
   if(a.equals("revoke")||a.equals("reissue"))Store.run(c,"INSERT INTO notifications(user_id,message) SELECT user_id,? FROM farmer_cards WHERE public_card_id=?",a.equals("revoke")?"तुमचे सेवा कार्ड रद्द केले आहे. मदतीसाठी संपर्क करा.":"तुमचे सेवा कार्ड नव्या माहितीसह पुन्हा दिले आहे.",id);
   Store.audit(c,Auth.userId(q),"ADMIN_"+a.toUpperCase(Locale.ROOT),id);Json.send(r,200,Map.of("ok",true));
  }catch(Exception e){log("admin",e);Json.send(r,500,Map.of("error","Action failed"));}
 }
}
