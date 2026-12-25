package in.mahadigitalkisan;
import java.net.URI;
import java.net.http.*;
import java.util.*;
final class Mail{
 static boolean configured(){return set("MDK_MAIL_FROM")&&set("MDK_MAIL_API_KEY");}
 private static boolean set(String k){var v=System.getenv(k);return v!=null&&!v.isBlank();}
 static boolean send(String to,String subject,String text)throws Exception{
  var body=Json.M.writeValueAsString(Map.of("sender",Map.of("email",System.getenv("MDK_MAIL_FROM")),"to",List.of(Map.of("email",to)),"subject",subject,"textContent",text));
  var h=HttpRequest.newBuilder(URI.create("https://api.brevo.com/v3/smtp/email")).header("api-key",System.getenv("MDK_MAIL_API_KEY")).header("Content-Type","application/json").POST(HttpRequest.BodyPublishers.ofString(body)).build();
  return HttpClient.newHttpClient().send(h,HttpResponse.BodyHandlers.discarding()).statusCode()<300;
 }
}
