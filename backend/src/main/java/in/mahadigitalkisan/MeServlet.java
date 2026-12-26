package in.mahadigitalkisan;
import jakarta.servlet.annotation.*;
import jakarta.servlet.http.*;
import java.io.*;
import java.sql.*;
import java.util.*;
@WebServlet("/api/me")
public class MeServlet extends HttpServlet{
 protected void doGet(HttpServletRequest q,HttpServletResponse r)throws IOException{
  if(!Auth.requireUser(q,r))return;long u=Auth.userId(q);
  try(var c=Db.connect()){
   var user=Store.rows(c,"SELECT email,role,IF(email_verified_at IS NULL,'','yes') AS verified FROM users WHERE id=?",u).get(0);
   var prof=Store.rows(c,"SELECT full_name AS fullName,guardian_name AS guardianName,dob,mobile,address,village,taluka,district,state,pincode,farmer_reference AS farmerReference,land_info AS landInfo,IF(photo_path IS NULL,'','yes') AS photo FROM farmer_profiles WHERE user_id=?",u);
   Json.send(r,200,Map.of("user",user,"profile",prof.isEmpty()?Map.of():prof.get(0),
    "orders",Store.rows(c,"SELECT o.public_order_id AS orderId,o.card_type AS type,o.status,o.amount_paise AS amount,o.created_at AS created,o.verified_at AS paidAt,fc.public_card_id AS cardId,IF(fc.id IS NULL,'',CONCAT('MDK-',LPAD(fc.id,6,'0'))) AS cardNo,fc.created_at AS issued,IF(fc.revoked_at IS NULL,'','yes') AS revoked,fc.holder_name AS holder,fc.village,fc.taluka,fc.district FROM card_orders o LEFT JOIN farmer_cards fc ON fc.order_id=o.id WHERE o.user_id=? ORDER BY o.id DESC LIMIT 50",u),
    "documents",Store.rows(c,"SELECT id,original_filename AS name,mime_type AS type,review_status AS status,created_at AS created FROM documents WHERE user_id=? ORDER BY id DESC LIMIT 50",u),
    "notifications",Store.rows(c,"SELECT message,created_at AS created FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 20",u),
    "tickets",Store.rows(c,"SELECT kind,message,reply,status,created_at AS created FROM support_tickets WHERE user_id=? ORDER BY id DESC LIMIT 20",u),
    "activity",Store.rows(c,"SELECT event_type AS event,created_at AS created FROM audit_logs WHERE actor_user_id=? ORDER BY id DESC LIMIT 20",u)));
  }catch(Exception e){log("me",e);Json.send(r,500,Map.of("error","Could not load account"));}
 }
 protected void doPost(HttpServletRequest q,HttpServletResponse r)throws IOException{
  if(!Auth.requireUser(q,r))return;long u=Auth.userId(q);
  try(var c=Db.connect()){
   var in=Json.M.readTree(q.getInputStream());
   String name=in.path("fullName").asText("").trim(),mobile=in.path("mobile").asText("").trim(),pin=in.path("pincode").asText("").trim(),dob=in.path("dob").asText("").trim();
   if(name.length()<2||!mobile.matches("|[0-9]{10}")||!pin.matches("|[0-9]{6}")||!dob.matches("|\\d{4}-\\d{2}-\\d{2}")){Json.send(r,400,Map.of("error","Check name, mobile, PIN code and date"));return;}
   var a=new ArrayList<Object>();a.add(name);a.add(mobile);a.add(pin);a.add(dob.isEmpty()?null:java.sql.Date.valueOf(dob));
   for(String k:new String[]{"guardianName","address","village","taluka","district","state","farmerReference","landInfo"})a.add(in.path(k).asText("").trim());
   a.add(u);
   Store.run(c,"UPDATE farmer_profiles SET full_name=?,mobile=?,pincode=?,dob=?,guardian_name=?,address=?,village=?,taluka=?,district=?,state=?,farmer_reference=?,land_info=? WHERE user_id=?",a.toArray());
   Store.audit(c,u,"PROFILE_UPDATED",null);Json.send(r,200,Map.of("ok",true));
  }catch(IllegalArgumentException e){Json.send(r,400,Map.of("error","Invalid date"));}
   catch(Exception e){log("me",e);Json.send(r,500,Map.of("error","Could not save"));}
 }
}
