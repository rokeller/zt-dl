package exec

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func addExecutable(t *testing.T, dir, name string) {
	t.Helper()
	path := filepath.Join(dir, name)
	if err := os.WriteFile(path, []byte("#!/bin/sh\nexit 0\n"), 0o755); err != nil {
		t.Fatal(err)
	}
}

func TestExecutablesPresent(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("PATH", dir)

	if err := ExecutablesPresent(); err == nil || !strings.Contains(err.Error(), "ffmpeg") {
		t.Fatalf("expected missing ffmpeg error, got %v", err)
	}

	addExecutable(t, dir, "ffmpeg")
	if err := ExecutablesPresent(); err == nil || !strings.Contains(err.Error(), "ffprobe") {
		t.Fatalf("expected missing ffprobe error, got %v", err)
	}

	addExecutable(t, dir, "ffprobe")
	if err := ExecutablesPresent(); err != nil {
		t.Fatalf("expected both executables to be found, got %v", err)
	}
}
