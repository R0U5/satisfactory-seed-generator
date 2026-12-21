// oneclick-installer launcher (Go)
// Tiny native Windows launcher: no console, single-instance mutex, logging,
// friendly error dialog, and --selftest.
//
// Build example:
//
//	go build -ldflags "-X main.appName=MyApp -X main.title=MyApp \
//	  -X main.target=app.exe -X main.mutex=MyApp-SingleInstance \
//	  -X main.newConsoleFlag=false -X main.waitExitFlag=false" \
//	  -o launcher.exe launcher.go
package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

var (
	appName        = "App"
	title          = "App"
	target         = "app.exe"
	mutexName      = "App-SingleInstance"
	newConsoleFlag = "false"
	waitExitFlag   = "false"
	selftestArg    = "--selftest"
)

var (
	newConsole = newConsoleFlag != "false"
	waitExit   = waitExitFlag != "false"
)

const (
	createNewConsole = 0x00000100
	figureTimeout    = 15 * time.Second
)

func logPath() (string, error) {
	local := os.Getenv("LOCALAPPDATA")
	if local == "" {
		return "", fmt.Errorf("LOCALAPPDATA is not set")
	}
	dir := filepath.Join(local, displayName(), "logs")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	return filepath.Join(dir, "launcher.log"), nil
}

func displayName() string {
	return strings.ReplaceAll(appName, "_", " ")
}

func logf(format string, args ...interface{}) {
	path, err := logPath()
	if err != nil {
		return
	}
	f, err := os.OpenFile(path, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return
	}
	defer f.Close()
	fmt.Fprintf(f, "%s %s\n", time.Now().Format(time.RFC3339), fmt.Sprintf(format, args...))
}

func msgBox(text string) {
	user32 := syscall.NewLazyDLL("user32.dll")
	proc := user32.NewProc("MessageBoxW")
	rc, _, _ := proc.Call(
		0,
		uintptr(unsafe.Pointer(syscall.StringToUTF16Ptr(text))),
		uintptr(unsafe.Pointer(syscall.StringToUTF16Ptr(displayName()))),
		0x00000001, // MB_OK | MB_ICONERROR
	)
	_ = rc
}

func infoBox(text string) {
	user32 := syscall.NewLazyDLL("user32.dll")
	proc := user32.NewProc("MessageBoxW")
	rc, _, _ := proc.Call(
		0,
		uintptr(unsafe.Pointer(syscall.StringToUTF16Ptr(text))),
		uintptr(unsafe.Pointer(syscall.StringToUTF16Ptr(displayName()))),
		0x00000040, // MB_OK | MB_ICONINFORMATION
	)
	_ = rc
}

func installDir() string {
	exe, err := os.Executable()
	if err != nil {
		return ""
	}
	return filepath.Dir(exe)
}

func buildTarget() string {
	dir := installDir()
	if dir == "" {
		return target
	}
	return filepath.Join(dir, target)
}

func exists(path string) bool {
	st, err := os.Stat(path)
	return err == nil && !st.IsDir()
}

func isScript(path string) bool {
	lc := strings.ToLower(path)
	return strings.HasSuffix(lc, ".cmd") || strings.HasSuffix(lc, ".bat")
}

func commandFor(targetPath string) *exec.Cmd {
	if isScript(targetPath) {
		return exec.Command("cmd.exe", "/c", targetPath)
	}
	return exec.Command(targetPath)
}

func run(targetPath, args string, wait bool) (int, error) {
	cmd := commandFor(targetPath)
	if args != "" {
		cmd.Args = append(cmd.Args, strings.Fields(args)...)
	}
	cmd.Dir = filepath.Dir(targetPath)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	if runtime.GOOS == "windows" {
		cmd.SysProcAttr = &syscall.SysProcAttr{
			CreationFlags: createNewConsole,
		}
		if !newConsole {
			cmd.SysProcAttr.CreationFlags = 0
		}
	}
	if err := cmd.Start(); err != nil {
		return -1, err
	}
	if !wait {
		return 0, nil
	}
	err := cmd.Wait()
	if err != nil {
		if ee, ok := err.(*exec.ExitError); ok {
			return ee.ExitCode(), nil
		}
		return -1, err
	}
	return 0, nil
}

func selftest() int {
	t := buildTarget()
	if !exists(t) {
		msg := fmt.Sprintf("Launcher cannot find the application:\n\n%s\n\nReinstall the app.", t)
		fmt.Fprintln(os.Stderr, msg)
		msgBox(msg)
		logf("ERROR selftest missing target %s", t)
		return 1
	}
	logf("INFO selftest starting for %s", t)

	cmd := commandFor(t)
	cmd.Args = append(cmd.Args, selftestArg)
	cmd.Dir = filepath.Dir(t)
	if runtime.GOOS == "windows" {
		cmd.SysProcAttr = &syscall.SysProcAttr{CreationFlags: 0}
	}
	done := make(chan error, 1)
	if err := cmd.Start(); err != nil {
		logf("ERROR selftest start: %v", err)
		msgBox(fmt.Sprintf("Could not start the selftest:\n\n%v", err))
		return 1
	}
	go func() { done <- cmd.Wait() }()

	select {
	case err := <-done:
		if err != nil {
			if ee, ok := err.(*exec.ExitError); ok {
				logf("ERROR selftest exit code %d", ee.ExitCode())
				msgBox(fmt.Sprintf("The application selftest failed (exit code %d).\n\nSee the launcher log.", ee.ExitCode()))
				return ee.ExitCode()
			}
			logf("ERROR selftest: %v", err)
			msgBox(fmt.Sprintf("The application selftest failed:\n\n%v", err))
			return 1
		}
		logf("INFO selftest passed")
		return 0
	case <-time.After(figureTimeout):
		_ = cmd.Process.Kill()
		logf("ERROR selftest timeout after %s", figureTimeout)
		msgBox("The application did not exit on --selftest within the timeout.\n\nIt may not implement a selftest mode. See the launcher log.")
		return 1
	}
}

func main() {
	logf("INFO launcher started for %s", displayName())

	args := os.Args[1:]
	if len(args) > 0 && args[0] == "--selftest" {
		os.Exit(selftest())
	}
	if len(args) > 0 && (args[0] == "--help" || args[0] == "-h") {
		infoBox("Launch the application, or run with --selftest to verify the install.")
		return
	}

	kernel32 := syscall.NewLazyDLL("kernel32.dll")
	createMutex := kernel32.NewProc("CreateMutexW")
	name, _ := syscall.UTF16PtrFromString(mutexName)
	h, _, lastErr := createMutex.Call(0, 1, uintptr(unsafe.Pointer(name)))
	if h == 0 {
		msgBox(fmt.Sprintf("Could not create the single-instance mutex (error %d).\n\nSee the launcher log.", lastErr))
		logf("ERROR mutex: %d", lastErr)
		os.Exit(1)
	}
	if lastErr == syscall.Errno(183) {
		logf("WARN another instance is already running")
		infoBox("Another copy of this application is already running.")
		return
	}
	logf("INFO acquired single-instance mutex")

	t := buildTarget()
	if !exists(t) {
		msg := fmt.Sprintf("Launcher cannot find the application:\n\n%s\n\nReinstall the app.", t)
		logf("ERROR missing target %s", t)
		msgBox(msg)
		os.Exit(1)
	}

	argsLine := ""
	if len(args) > 0 {
		argsLine = strings.Join(args, " ")
	}
	code, err := run(t, argsLine, waitExit)
	if err != nil {
		msgBox(fmt.Sprintf("Could not start the application:\n\n%v\n\nSee the launcher log.", err))
		logf("ERROR start: %v", err)
		os.Exit(1)
	}
	logf("INFO launcher finished with exit code %d", code)
	if code != 0 {
		os.Exit(code)
	}
}
