package in.mahadigitalkisan;
import jakarta.servlet.annotation.*;
import jakarta.servlet.http.*;
import java.io.*;
import java.sql.*;
import java.util.*;
import jakarta.servlet.*;
@WebFilter("/api/*")
public class CsrfFilter implements Filter {
 private final java.util.Map<String,Integer> hits=new java.util.concurrent.ConcurrentHashMap<>();
 public void doFilter(ServletRequest a,ServletResponse b,FilterChain f)throws IOException,ServletException{
  var q=(HttpServletRequest)a;
  if(q.getMethod().equals("POST")&&!q.getServletPath().startsWith("/api/webhook")&&!"mdk".equals(q.getHeader("X-Requested-With"))){((HttpServletResponse)b).sendError(403);return;}
  var h=(HttpServletResponse)b;
  h.setHeader("X-Content-Type-Options","nosniff");h.setHeader("Cache-Control","no-store");
  String path=q.getServletPath();
  if(q.getMethod().equals("POST")&&(path.startsWith("/api/auth")||path.startsWith("/api/reset")||path.startsWith("/api/email")||path.startsWith("/api/register"))){
   String ip=q.getRemoteAddr(),x=q.getHeader("X-Forwarded-For");
   if("true".equals(System.getenv("MDK_BEHIND_PROXY"))&&x!=null)ip=x.substring(x.lastIndexOf(',')+1).trim();
   long min=System.currentTimeMillis()/60000;hits.keySet().removeIf(k->!k.startsWith(min+" "));
   if(hits.merge(min+" "+ip,1,Integer::sum)>10){h.sendError(429);return;}
  }
  f.doFilter(a,b);
 }
}
