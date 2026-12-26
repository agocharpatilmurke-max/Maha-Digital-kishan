package in.mahadigitalkisan;
import javax.crypto.Cipher;
import javax.crypto.spec.*;
import java.security.SecureRandom;
import java.util.*;
final class Vault{
 private static Cipher c(int mode,byte[] iv)throws Exception{
  byte[] k=Base64.getDecoder().decode(System.getenv("MDK_FILE_KEY"));
  var x=Cipher.getInstance("AES/GCM/NoPadding");x.init(mode,new SecretKeySpec(k,"AES"),new GCMParameterSpec(128,iv));return x;
 }
 static byte[] seal(byte[] d)throws Exception{byte[] iv=new byte[12];new SecureRandom().nextBytes(iv);byte[] e=c(1,iv).doFinal(d),o=Arrays.copyOf(iv,12+e.length);System.arraycopy(e,0,o,12,e.length);return o;}
 static byte[] open(byte[] d)throws Exception{return c(2,Arrays.copyOf(d,12)).doFinal(d,12,d.length-12);}
}
