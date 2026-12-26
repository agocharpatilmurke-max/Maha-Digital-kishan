package in.mahadigitalkisan;
import jakarta.servlet.annotation.*;
import jakarta.servlet.http.*;
import java.io.*;
import java.util.*;
@WebServlet("/api/admin/report")
public class ReportServlet extends HttpServlet{
 protected void doGet(HttpServletRequest q,HttpServletResponse r)throws IOException{
  if(!Auth.requireUser(q,r))return;
  try(var c=Db.connect();var a=c.prepareStatement("SELECT 1 FROM users WHERE id=? AND role='ADMIN'")){
   a.setLong(1,Auth.userId(q));if(!a.executeQuery().next()){r.sendError(403);return;}
   int days="month".equals(q.getParameter("range"))?30:"week".equals(q.getParameter("range"))?7:1;
   try(var p=c.prepareStatement("SELECT public_order_id,card_type,status,amount_paise/100,created_at,verified_at FROM card_orders WHERE created_at>=NOW()-INTERVAL ? DAY ORDER BY id")){
    p.setInt(1,days);var x=p.executeQuery();r.setContentType("text/csv;charset=UTF-8");r.setHeader("Content-Disposition","attachment; filename=report.csv");
    var w=r.getWriter();w.println("order,card,status,amount,created,verified");
    while(x.next()){var row=new StringJoiner(",");for(int i=1;i<=6;i++)row.add(Objects.toString(x.getString(i),""));w.println(row);}
   }
  }catch(Exception e){log("report",e);r.sendError(500);}
 }
}
