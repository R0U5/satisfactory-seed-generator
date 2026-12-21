package main

import (
	"embed"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"time"

	webview "github.com/webview/webview_go"
)

//go:embed web
var webFS embed.FS

const appName = "Satisfactory Seed Generator"

func logf(format string, args ...interface{}) {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		return
	}
	dir := filepath.Join(base, appName, "logs")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return
	}
	f, err := os.OpenFile(filepath.Join(dir, "app.log"), os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return
	}
	defer f.Close()
	fmt.Fprintf(f, "%s %s\n", time.Now().UTC().Format(time.RFC3339), fmt.Sprintf(format, args...))
}

func newHandler() http.Handler {
	sub, err := fs.Sub(webFS, "web")
	if err != nil {
		panic(err)
	}
	files := http.FileServer(http.FS(sub))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Cross-Origin-Opener-Policy", "same-origin")
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		files.ServeHTTP(w, r)
	})
}

func checkEmbedded(sub fs.FS) error {
	for _, path := range []string{
		"index.html",
		"favicon.svg",
		"dist/demo.js",
		"src/resources/default-world.json",
		"src/resources/world-outline.json",
		"src/resources/terrain-map.jpg",
	} {
		if _, err := fs.Stat(sub, path); err != nil {
			return fmt.Errorf("missing embedded asset %s: %w", path, err)
		}
	}
	return nil
}

func runSelftest() int {
	sub, err := fs.Sub(webFS, "web")
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return 1
	}
	if err := checkEmbedded(sub); err != nil {
		fmt.Fprintln(os.Stderr, err)
		return 1
	}

	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return 1
	}
	defer ln.Close()

	srv := &http.Server{Handler: newHandler(), ReadHeaderTimeout: 5 * time.Second}
	go func() {
		_ = srv.Serve(ln)
	}()
	defer srv.Close()

	client := &http.Client{Timeout: 3 * time.Second}
	for _, path := range []string{"/", "/dist/demo.js"} {
		resp, err := client.Get("http://" + ln.Addr().String() + path)
		if err != nil {
			fmt.Fprintln(os.Stderr, err)
			return 1
		}
		body := make([]byte, 1)
		_, _ = resp.Body.Read(body)
		resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			fmt.Fprintf(os.Stderr, "selftest: %s returned %d\n", path, resp.StatusCode)
			return 1
		}
	}
	fmt.Println("selftest ok")
	return 0
}

func main() {
	if len(os.Args) > 1 {
		switch os.Args[1] {
		case "--selftest":
			os.Exit(runSelftest())
		case "--help", "-h":
			fmt.Printf("Launch %s, or run with --selftest to verify the embedded web payload.\n", appName)
			return
		}
	}

	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		fmt.Fprintf(os.Stderr, "listen: %v\n", err)
		os.Exit(1)
	}
	url := "http://" + ln.Addr().String() + "/"

	srv := &http.Server{Handler: newHandler(), ReadHeaderTimeout: 10 * time.Second}
	go func() {
		if err := srv.Serve(ln); err != nil && err != http.ErrServerClosed {
			logf("server error: %v", err)
		}
	}()
	logf("serving %s", url)

	w := webview.New(false)
	if w == nil {
		fmt.Fprintln(os.Stderr, "could not create the web view")
		os.Exit(1)
	}
	defer w.Destroy()
	w.SetTitle(appName)
	w.SetSize(1400, 950, webview.HintNone)
	w.Navigate(url)
	w.Run()
	_ = srv.Close()
}
