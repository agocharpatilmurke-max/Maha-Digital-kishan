package in.mahadigitalkisan;
import com.google.zxing.*;
import com.google.zxing.qrcode.QRCodeWriter;
import jakarta.servlet.http.HttpServletResponse;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.nio.file.*;
import java.sql.Connection;
import javax.imageio.ImageIO;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
final class CardPdf {
 private static void page(PDDocument doc,BufferedImage img)throws Exception{
  var size=new PDRectangle(242.65f,153f);var page=new PDPage(size);doc.addPage(page);
  try(var s=new PDPageContentStream(doc,page)){s.drawImage(LosslessFactory.createFromImage(doc,img),0,0,size.getWidth(),size.getHeight());}
 }
 static void write(Connection c,String id,HttpServletResponse res)throws Exception{
  try(var p=c.prepareStatement("SELECT holder_name,guardian_name,village,taluka,district,card_type,photo_path,CONCAT('MDK-',LPAD(id,6,'0')),DATE_FORMAT(created_at,'%d-%m-%Y') FROM farmer_cards WHERE public_card_id=?");PDDocument doc=new PDDocument()){
   p.setString(1,id);var x=p.executeQuery();x.next();
   BufferedImage photo=x.getString(7)==null?null:ImageIO.read(new ByteArrayInputStream(Vault.open(Files.readAllBytes(Path.of(x.getString(7))))));
   String base=System.getenv().getOrDefault("MDK_BASE_URL","http://localhost:8080/maha-digital-kisan");
   var m=new QRCodeWriter().encode(base+"/index.html?id="+id,BarcodeFormat.QR_CODE,0,0);
   var qr=new boolean[m.getWidth()][m.getHeight()];
   for(int a=0;a<m.getWidth();a++)for(int b=0;b<m.getHeight();b++)qr[a][b]=m.get(a,b);
   String[] v={x.getString(1),x.getString(2),x.getString(3),x.getString(4),x.getString(5)};
   page(doc,CardImage.front(v,x.getString(6),photo));page(doc,CardImage.back(x.getString(8),x.getString(9),qr));
   res.setContentType("application/pdf");res.setHeader("Content-Disposition","attachment; filename=service-card.pdf");doc.save(res.getOutputStream());
  }
 }
}
