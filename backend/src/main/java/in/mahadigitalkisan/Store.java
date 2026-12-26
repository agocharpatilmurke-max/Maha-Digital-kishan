package in.mahadigitalkisan;
import jakarta.servlet.annotation.*;
import jakarta.servlet.http.*;
import java.io.*;
import java.sql.*;
import java.util.*;
final class Store{
 static int run(Connection c,String sql,Object... a)throws SQLException{
  try(var p=c.prepareStatement(sql)){for(int i=0;i<a.length;i++)p.setObject(i+1,a[i]);return p.executeUpdate();}
 }
 static List<Map<String,Object>> rows(Connection c,String sql,Object... a)throws SQLException{
  try(var p=c.prepareStatement(sql)){
   for(int i=0;i<a.length;i++)p.setObject(i+1,a[i]);
   var x=p.executeQuery();var m=x.getMetaData();var out=new ArrayList<Map<String,Object>>();
   while(x.next()){var r=new LinkedHashMap<String,Object>();for(int i=1;i<=m.getColumnCount();i++){var v=x.getObject(i);r.put(m.getColumnLabel(i),v==null?"":v.toString());}out.add(r);}
   return out;
  }
 }
 static void audit(Connection c,Long user,String event,Object entity)throws SQLException{
  run(c,"INSERT INTO audit_logs(actor_user_id,event_type,entity_id) VALUES(?,?,?)",user,event,entity==null?null:String.valueOf(entity));
 }
}
