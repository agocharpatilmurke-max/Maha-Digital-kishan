package in.mahadigitalkisan;

import java.io.InputStream;
import java.sql.Connection;
import java.sql.DriverManager;
import java.util.Properties;

public final class Db {
  private static final Properties P = new Properties();
  static {
    try (InputStream in = Db.class.getResourceAsStream("/db.properties")) {
      if (in != null) P.load(in);
    } catch (Exception e) { throw new ExceptionInInitializerError(e); }
  }
  static {
    // Tomcat does not auto-load JDBC drivers from WEB-INF/lib
    try { Class.forName("com.mysql.cj.jdbc.Driver"); } catch (ClassNotFoundException e) { throw new ExceptionInInitializerError(e); }
  }
  private Db() {}
  public static Connection connect() throws Exception {
    String url = System.getenv().getOrDefault("MDK_DB_URL", P.getProperty("db.url", ""));
    String user = System.getenv().getOrDefault("MDK_DB_USER", P.getProperty("db.username", ""));
    String pass = System.getenv().getOrDefault("MDK_DB_PASSWORD", P.getProperty("db.password", ""));
    if (url.isBlank() || user.isBlank()) throw new IllegalStateException("Database configuration missing");
    return DriverManager.getConnection(url, user, pass);
  }
}
