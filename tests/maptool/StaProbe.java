import java.awt.EventQueue;
import java.io.File;
import java.lang.reflect.Field;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;
import javafx.application.Platform;
import javafx.scene.web.WebEngine;
import net.rptools.maptool.client.AppActions;
import net.rptools.maptool.client.MapTool;
import net.rptools.maptool.client.RemoteServerConfig;
import net.rptools.maptool.client.macro.MacroManager;
import net.rptools.maptool.model.library.LibraryManager;
import net.rptools.maptool.model.library.addon.AddOnLibraryImporter;

/**
 * A MapTool client that stays connected and runs commands dropped into a directory.
 *
 * <p>Usage: StaProbe PORT NAME PASSWORD DIR VERSION [MTLIB...]
 *
 * <p>It starts MapTool, connects to the server on 127.0.0.1:PORT as NAME, imports the add-on files given
 * (replacing any already loaded), writes DIR/ready, then runs commands. Commands are files DIR/N.ext, run in
 * order of N; the answer goes to DIR/N.out:
 *
 * <ul>
 *   <li>N.js: the body of an async function, run in the "STA 2E" HTML5 frame (or the frame named on a
 *       first line "//FRAME: name"); its return value as JSON.
 *   <li>N.mt: a chat line or slash command, run as if typed.
 *   <li>N.chat: the chat log text (plain), last 6000 characters.
 *   <li>N.shot: a screenshot of the whole display, to DIR/N.png.
 *   <li>N.quit: exit.
 * </ul>
 *
 * <p>Message dialogs are closed as they appear and logged as "PROBE dialog: ...".
 */
public class StaProbe {
  static final String FRAME = "STA 2E";

  static <T> T onEdt(Supplier<T> s) throws Exception {
    Object[] out = new Object[1];
    EventQueue.invokeAndWait(() -> out[0] = s.get());
    @SuppressWarnings("unchecked")
    T t = (T) out[0];
    return t;
  }

  static <T> T onFx(Supplier<T> s) throws Exception {
    var f = new CompletableFuture<T>();
    Platform.runLater(
        () -> {
          try {
            f.complete(s.get());
          } catch (Throwable e) {
            f.completeExceptionally(e);
          }
        });
    return f.get(30, TimeUnit.SECONDS);
  }

  static void dismissDialogs() {
    Thread t =
        new Thread(
            () -> {
              while (true) {
                try {
                  for (java.awt.Window w : java.awt.Window.getWindows()) {
                    if (w instanceof javax.swing.JDialog d && d.isShowing()) {
                      var pane = findPane(d.getContentPane());
                      if (pane != null) {
                        Object m = pane.getMessage();
                        String text =
                            m instanceof Object[] arr ? java.util.Arrays.deepToString(arr) : "" + m;
                        System.out.println("PROBE dialog: " + text.replaceAll("<[^>]*>", " ").trim());
                        EventQueue.invokeLater(
                            () -> pane.setValue(javax.swing.JOptionPane.CLOSED_OPTION));
                      }
                    }
                  }
                  Thread.sleep(1000);
                } catch (Exception e) {
                  // keep watching
                }
              }
            });
    t.setDaemon(true);
    t.start();
  }

  static javax.swing.JOptionPane findPane(java.awt.Container c) {
    for (java.awt.Component child : c.getComponents()) {
      if (child instanceof javax.swing.JOptionPane p) {
        return p;
      }
      if (child instanceof java.awt.Container cc) {
        var p = findPane(cc);
        if (p != null) {
          return p;
        }
      }
    }
    return null;
  }

  static boolean connected() {
    try {
      return onEdt(() -> !MapTool.isPersonalServer() && MapTool.getClient() != null)
          && onEdt(() -> MapTool.getFrame().getCurrentZoneRenderer() != null);
    } catch (Exception e) {
      return false;
    }
  }

  static String frameName = FRAME;

  static WebEngine engine() throws Exception {
    Class<?> hf = Class.forName("net.rptools.maptool.client.ui.htmlframe.HTMLFrame");
    Field frames = hf.getDeclaredField("frames");
    frames.setAccessible(true);
    Object frame = ((java.util.Map<?, ?>) frames.get(null)).get(frameName);
    if (frame == null) {
      return null;
    }
    Field panel = hf.getDeclaredField("panel");
    panel.setAccessible(true);
    Object p = panel.get(frame);
    Field mgr = p.getClass().getDeclaredField("webViewManager");
    mgr.setAccessible(true);
    Object m = mgr.get(p);
    return (WebEngine) m.getClass().getMethod("getWebEngine").invoke(m);
  }

  static String runJs(int n, String body, int timeoutSec) throws Exception {
    WebEngine e = engine();
    if (e == null) {
      return "ERR no '" + frameName + "' frame";
    }
    String wrapped =
        "window.__pr = window.__pr || {}; delete window.__pr["
            + n
            + "]; (async function () {\n"
            + body
            + "\n})().then(function (v) { window.__pr["
            + n
            + "] = JSON.stringify(v === undefined ? null : v); }, function (x) { window.__pr["
            + n
            + "] = 'ERR ' + (x && x.message ? x.message + ' ' : '') + (x && x.stack || x); }); 'started'";
    onFx(() -> e.executeScript(wrapped));
    String probe = "(window.__pr && typeof window.__pr[" + n + "] === 'string') ? window.__pr[" + n + "] : null";
    long end = System.currentTimeMillis() + timeoutSec * 1000L;
    while (System.currentTimeMillis() < end) {
      Object v = onFx(() -> e.executeScript(probe));
      if (v instanceof String s) {
        return s;
      }
      Thread.sleep(250);
    }
    return "ERR timeout after " + timeoutSec + "s";
  }

  public static void main(String[] a) throws Exception {
    int port = Integer.parseInt(a[0]);
    String name = a[1], pass = a[2];
    Path dir = Path.of(a[3]);
    var version = MapTool.class.getDeclaredField("version");
    version.setAccessible(true);

    new Thread(
            () -> {
              try {
                MapTool.main(new String[0]);
              } catch (Throwable e) {
                e.printStackTrace();
              }
            })
        .start();
    for (int i = 0; i < 180 && MapTool.getFrame() == null; i++) {
      Thread.sleep(1000);
    }
    Thread.sleep(15000);
    version.set(null, a[4]);
    dismissDialogs();

    EventQueue.invokeLater(
        () -> AppActions.connectToServer(name, pass, new RemoteServerConfig.Socket("127.0.0.1", port)));
    for (int i = 0; i < 120 && !connected(); i++) {
      Thread.sleep(1000);
    }
    if (!connected()) {
      System.out.println("PROBE did not connect");
      System.exit(2);
    }
    Thread.sleep(8000);
    System.out.println("PROBE connected as " + name + ", GM: " + MapTool.getPlayer().isGM());

    for (int k = 5; k < a.length; k++) {
      var lib = new AddOnLibraryImporter().importFromFile(new File(a[k]));
      Object nsObj = lib.getNamespace();
      String ns = nsObj instanceof java.util.Optional<?> o ? String.valueOf(o.get()) : String.valueOf(nsObj);
      var manager = new LibraryManager();
      if (manager.addOnLibraryExists(ns)) {
        manager.deregisterAddOnLibrary(ns);
      }
      manager.reregisterAddOnLibrary(lib);
      Thread.sleep(3000);
      System.out.println("PROBE imported " + ns + " " + lib.getVersion());
    }
    Files.writeString(dir.resolve("ready"), "");

    for (int n = 1; ; n++) {
      Path found = null;
      while (found == null) {
        for (String ext : new String[] {"js", "mt", "chat", "shot", "quit"}) {
          Path f = dir.resolve(n + "." + ext);
          if (Files.exists(f)) {
            found = f;
          }
        }
        if (found == null) {
          Thread.sleep(200);
        }
      }
      Thread.sleep(100);
      String fn = found.getFileName().toString();
      String ext = fn.substring(fn.indexOf('.') + 1);
      String body = Files.readString(found);
      String out;
      try {
        switch (ext) {
          case "js" -> {
            frameName = FRAME;
            if (body.startsWith("//FRAME:")) {
              frameName = body.substring(8, body.indexOf('\n')).trim();
            }
            out = runJs(n, body, 120);
          }
          case "mt" -> {
            EventQueue.invokeAndWait(() -> MacroManager.executeMacro(body.trim()));
            Thread.sleep(1500);
            out = "ok";
          }
          case "chat" -> {
            String t =
                onEdt(() -> MapTool.getFrame().getCommandPanel().getMessageHistory())
                    .replaceAll("(?s)<style.*?</style>", "")
                    .replaceAll("<[^>]+>", " ")
                    .replaceAll("&nbsp;", " ")
                    .replaceAll("[ \\t]+", " ")
                    .replaceAll("\\s*\\n\\s*", "\n");
            out = t.length() > 6000 ? t.substring(t.length() - 6000) : t;
          }
          case "shot" -> {
            var r = new java.awt.Robot();
            var img = r.createScreenCapture(new java.awt.Rectangle(0, 0, 1920, 1080));
            javax.imageio.ImageIO.write(img, "png", dir.resolve(n + ".png").toFile());
            out = "ok";
          }
          case "quit" -> {
            Files.writeString(dir.resolve(n + ".out"), "bye");
            System.exit(0);
            return;
          }
          default -> out = "ERR unknown";
        }
      } catch (Throwable e) {
        out = "ERR " + e;
      }
      Files.writeString(dir.resolve(n + ".tmp"), out);
      Files.move(dir.resolve(n + ".tmp"), dir.resolve(n + ".out"));
    }
  }
}
