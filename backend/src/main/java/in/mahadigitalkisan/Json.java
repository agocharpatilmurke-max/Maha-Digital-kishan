package in.mahadigitalkisan;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Map;
public final class Json {
  public static final ObjectMapper M = new ObjectMapper();
  private Json() {}
  public static void send(HttpServletResponse r, int status, Map<String,?> body) throws IOException {
    r.setStatus(status); r.setContentType("application/json;charset=UTF-8");
    M.writeValue(r.getOutputStream(), body);
  }
}
