package in.mahadigitalkisan;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.sql.*;
import java.util.*;
@WebServlet(urlPatterns={"/api/orders","/api/orders/*"})
public class OrderServlet extends HttpServlet {
 protected void doPost(HttpServletRequest req,HttpServletResponse res)throws IOException {
  if(!Auth.requireUser(req,res))return;
  try {
   var body=Json.M.readTree(req.getInputStream());
   String type=body.path("cardType").asText("FARMER_ID");
   if(!Set.of("FARMER_ID","MAHA_ID","BACHAT_GAT").contains(type)){Json.send(res,400,Map.of("error","Invalid card type"));return;}
   String id,rz="",key=System.getenv("RAZORPAY_KEY_ID"),sec=System.getenv("RAZORPAY_KEY_SECRET");
   try(Connection c=Db.connect()){
    long u=Auth.userId(req);c.setAutoCommit(false);
    if(Store.rows(c,"SELECT id FROM farmer_profiles WHERE user_id=? AND full_name<>'' AND village<>'' AND taluka<>'' AND district<>'' FOR UPDATE",u).isEmpty()){Json.send(res,422,Map.of("error","Complete your profile first"));return;}
    if(!Store.rows(c,"SELECT o.id FROM card_orders o JOIN farmer_cards f ON f.order_id=o.id WHERE o.user_id=? AND o.card_type=? AND o.status='SUCCESS'",u,type).isEmpty()){Json.send(res,409,Map.of("error","You already have this card. Ask for a correction in Help."));return;}
    var old=Store.rows(c,"SELECT public_order_id AS id,provider_order_id AS rz FROM card_orders WHERE user_id=? AND card_type=? AND status='PENDING' ORDER BY id DESC LIMIT 1",u,type);
    if(old.isEmpty()){id=UUID.randomUUID().toString();Store.run(c,"INSERT INTO card_orders(public_order_id,user_id,card_type,amount_paise) VALUES(?,?,?,1800)",id,u,type);Store.audit(c,u,"ORDER_CREATED",id);}
    else{id=(String)old.get(0).get("id");rz=(String)old.get(0).get("rz");}
    if(rz.isEmpty()&&key!=null&&!key.isBlank()&&sec!=null){
     var h=java.net.http.HttpRequest.newBuilder(java.net.URI.create("https://api.razorpay.com/v1/orders")).header("Content-Type","application/json")
      .header("Authorization","Basic "+Base64.getEncoder().encodeToString((key+":"+sec).getBytes()))
      .POST(java.net.http.HttpRequest.BodyPublishers.ofString("{\"amount\":1800,\"currency\":\"INR\",\"receipt\":\""+id+"\"}")).build();
     var x=java.net.http.HttpClient.newHttpClient().send(h,java.net.http.HttpResponse.BodyHandlers.ofString());
     if(x.statusCode()!=200)throw new IOException("Provider order failed");
     rz=Json.M.readTree(x.body()).path("id").asText();
     Store.run(c,"UPDATE card_orders SET provider_order_id=? WHERE public_order_id=?",rz,id);
    }
    c.commit();
   }
   Json.send(res,201,Map.of("providerOrderId",rz,"keyId",key==null?"":key,"orderId",id,"amount","18.00","currency","INR","status","PENDING",
    "message","Order created. A real provider checkout must be configured before accepting payment."));
  }catch(Exception e){getServletContext().log("Order creation failed",e);Json.send(res,500,Map.of("error","Could not create order"));}
 }
 protected void doGet(HttpServletRequest req,HttpServletResponse res)throws IOException {
  if(!Auth.requireUser(req,res))return;
  String id=req.getPathInfo()==null?"":req.getPathInfo().replace("/","");
  if(id.isEmpty()){
   try(Connection c=Db.connect();var p=c.prepareStatement("SELECT o.card_type,o.status,fc.public_card_id,o.public_order_id FROM card_orders o LEFT JOIN farmer_cards fc ON fc.order_id=o.id WHERE o.user_id=? ORDER BY o.id DESC LIMIT 50")){
    p.setLong(1,Auth.userId(req));var x=p.executeQuery();var l=new ArrayList<Map<String,String>>();
    while(x.next())l.add(Map.of("type",x.getString(1),"status",x.getString(2),"cardId",Objects.toString(x.getString(3),""),"orderId",x.getString(4)));
    Json.send(res,200,Map.of("orders",l));
   }catch(Exception e){log("list",e);Json.send(res,500,Map.of("error","Could not list orders"));}
   return;
  }
  try(Connection c=Db.connect();PreparedStatement p=c.prepareStatement(
   "SELECT public_order_id,status,amount_paise,currency FROM card_orders WHERE public_order_id=? AND user_id=?")){
   p.setString(1,id);p.setLong(2,Auth.userId(req));
   try(ResultSet r=p.executeQuery()){if(!r.next()){Json.send(res,404,Map.of("error","Order not found"));return;}
    Json.send(res,200,Map.of("orderId",r.getString(1),"status",r.getString(2),"amount",String.format("%.2f",r.getInt(3)/100.0),"currency",r.getString(4)));}
  }catch(Exception e){getServletContext().log("Order lookup failed",e);Json.send(res,500,Map.of("error","Could not read order"));}
 }
}
