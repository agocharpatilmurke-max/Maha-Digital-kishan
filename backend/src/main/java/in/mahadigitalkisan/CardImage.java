package in.mahadigitalkisan;
import java.awt.*;
import java.awt.font.*;
import java.awt.image.BufferedImage;
/** Draws the card with Java2D so that Marathi (Devanagari) is shaped correctly. */
final class CardImage {
 static final int W=1011,H=638;
 private static final Color GREEN=new Color(13,74,43),GOLD=new Color(227,165,26),INK=new Color(16,48,31);
 private static Font font(String sample,int size){
  for(String n:new String[]{"Noto Sans Devanagari","FreeSans",Font.SANS_SERIF}){
   var f=new Font(n,Font.BOLD,size);if(f.canDisplayUpTo(sample)<0)return f;}
  return new Font(Font.SANS_SERIF,Font.BOLD,size);
 }
 private static void text(Graphics2D g,String t,int x,int y,int size,int max,Color c){
  if(t==null||t.isBlank())return;
  g.setColor(c);var f=font(t,size);
  while(size>14&&new TextLayout(t,f,g.getFontRenderContext()).getAdvance()>max)f=font(t,--size);
  new TextLayout(t,f,g.getFontRenderContext()).draw(g,x,y);
 }
 private static Graphics2D base(BufferedImage i,String title){
  var g=i.createGraphics();
  g.setRenderingHint(RenderingHints.KEY_ANTIALIASING,RenderingHints.VALUE_ANTIALIAS_ON);
  g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING,RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
  g.setColor(Color.WHITE);g.fillRect(0,0,W,H);
  g.setColor(GREEN);g.fillRect(0,0,W,115);g.setColor(GOLD);g.fillRect(0,115,W,12);
  text(g,title,42,78,48,W-84,Color.WHITE);
  return g;
 }
 static String label(String type){
  return switch(type){case "MAHA_ID"->"महा सेवा कार्ड";case "BACHAT_GAT"->"बचत गट सेवा कार्ड";default->"शेतकरी सेवा कार्ड";};
 }
 /** Original category marks (not government or third-party logos). */
 private static void mark(Graphics2D g,String type,int x,int y){
  g.setColor(GOLD);g.fillOval(x,y,70,70);g.setColor(GREEN);g.setStroke(new BasicStroke(6,BasicStroke.CAP_ROUND,BasicStroke.JOIN_ROUND));
  switch(type){
   case "MAHA_ID"->{g.drawRoundRect(x+14,y+19,42,32,6,6);g.fillOval(x+21,y+28,11,11);g.drawLine(x+39,y+31,x+48,y+31);g.drawLine(x+39,y+41,x+48,y+41);}
   case "BACHAT_GAT"->{for(int[] d:new int[][]{{35,22},{22,45},{48,45}})g.fillOval(x+d[0]-9,y+d[1]-9,18,18);g.drawPolygon(new int[]{x+35,x+22,x+48},new int[]{y+22,y+45,y+45},3);}
   default->{g.drawLine(x+35,y+55,x+35,y+30);g.fillOval(x+13,y+22,22,14);g.fillOval(x+35,y+15,22,14);}
  }
 }
 static BufferedImage front(String[] v,String type,BufferedImage photo){
  var i=new BufferedImage(W,H,BufferedImage.TYPE_INT_RGB);var g=base(i,"MAHA DIGITAL KISAN");
  text(g,label(type),130,185,40,W-172,GREEN);mark(g,type,42,138);
  if(photo!=null)g.drawImage(photo,42,220,230,285,null);
  g.setColor(GOLD);g.setStroke(new BasicStroke(5));g.drawRect(42,220,230,285);
  String[] l={"नाव: ","वडील/पती: ","गाव: ","तालुका: ","जिल्हा: "};
  for(int n=0;n<l.length;n++)text(g,l[n]+(v[n]==null?"":v[n]),310,260+n*60,36,W-350,INK);
  text(g,"खाजगी सेवा कार्ड. शासकीय ओळखपत्र नाही. / Private card, not a government ID.",42,595,26,W-84,INK);
  g.dispose();return i;
 }
 static BufferedImage back(String no,String issued,boolean[][] qr){
  var i=new BufferedImage(W,H,BufferedImage.TYPE_INT_RGB);var g=base(i,"कार्ड तपशील / Card details");
  text(g,"कार्ड क्रमांक: "+no,42,230,36,520,INK);text(g,"दिल्याची तारीख: "+issued,42,290,32,520,INK);
  text(g,"तपासणीसाठी QR स्कॅन करा.",42,380,34,520,INK);
  text(g,"हा शासकीय दस्तऐवज नाही. / Not an official document.",42,595,26,W-84,INK);
  int cell=390/qr.length,x0=W-42-cell*qr.length;g.setColor(Color.BLACK);
  for(int a=0;a<qr.length;a++)for(int b=0;b<qr.length;b++)if(qr[a][b])g.fillRect(x0+a*cell,165+b*cell,cell,cell);
  g.dispose();return i;
 }
}
