package cmd

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/spf13/cobra"
)

func useNonTerminalStdin(t *testing.T) {
	t.Helper()
	reader, writer, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}

	original := os.Stdin
	os.Stdin = reader
	t.Cleanup(func() {
		os.Stdin = original
		_ = reader.Close()
	})
}

func addCommandExecutables(t *testing.T) {
	t.Helper()
	dir := t.TempDir()
	for _, name := range []string{"ffmpeg", "ffprobe"} {
		path := filepath.Join(dir, name)
		if err := os.WriteFile(path, []byte("#!/bin/sh\nexit 0\n"), 0o755); err != nil {
			t.Fatal(err)
		}
	}
	t.Setenv("PATH", dir)
}

func TestCommandDefinitionsAndFlags(t *testing.T) {
	if downloadRecordingCmd.Use != "download" ||
		len(downloadRecordingCmd.Aliases) != 1 ||
		downloadRecordingCmd.Aliases[0] != "get-recording" {
		t.Fatalf("unexpected download command definition: %#v", downloadRecordingCmd)
	}
	if listRecordingsCmd.Use != "list" ||
		len(listRecordingsCmd.Aliases) != 1 ||
		listRecordingsCmd.Aliases[0] != "list-recordings" {
		t.Fatalf("unexpected list command definition: %#v", listRecordingsCmd)
	}
	if interactiveCmd.Use != "interactive" {
		t.Fatalf("unexpected interactive command name: %q", interactiveCmd.Use)
	}

	for _, command := range []*cobra.Command{rootCmd, downloadRecordingCmd, listRecordingsCmd, interactiveCmd} {
		email := command.Flags().Lookup(string(Email))
		domain := command.Flags().Lookup(string(Domain))
		if email == nil || email.DefValue != "" {
			t.Errorf("%s: expected email flag with empty default", command.Name())
		}
		if domain == nil || domain.DefValue != "zattoo.com" {
			t.Errorf("%s: expected domain flag default zattoo.com", command.Name())
		}
	}

	for _, name := range []string{"out", "rid", string(Overwrite), string(SelectStreams)} {
		if downloadRecordingCmd.Flags().Lookup(name) == nil {
			t.Errorf("download command is missing --%s", name)
		}
	}
	for _, name := range []string{string(OutDir), string(Port), string(OpenWebUI), string(Overwrite), string(SelectStreams)} {
		if interactiveCmd.Flags().Lookup(name) == nil {
			t.Errorf("interactive command is missing --%s", name)
		}
	}
}

func TestExecuteDisplaysHelp(t *testing.T) {
	var output bytes.Buffer
	originalOut, originalErr := rootCmd.OutOrStdout(), rootCmd.ErrOrStderr()
	rootCmd.SetOut(&output)
	rootCmd.SetErr(&output)
	rootCmd.SetArgs([]string{"--help"})
	defer func() {
		rootCmd.SetOut(originalOut)
		rootCmd.SetErr(originalErr)
		rootCmd.SetArgs(nil)
	}()

	Execute(context.Background())
	if !strings.Contains(output.String(), "Tool to help downloading recordings from Zattoo") {
		t.Fatalf("expected help output, got %q", output.String())
	}
}

func TestRunDownloadRecordingRequiresExecutables(t *testing.T) {
	t.Setenv("PATH", t.TempDir())
	err := runDownloadRecordingCmd(&cobra.Command{}, nil)
	if err == nil || !strings.Contains(err.Error(), "ffmpeg") {
		t.Fatalf("expected missing ffmpeg error, got %v", err)
	}
}

func TestRunDownloadRecordingRejectsManualStreamSelection(t *testing.T) {
	addCommandExecutables(t)

	command := &cobra.Command{}
	addEmailAndDomainFlags(command)
	addDownloadFlags(command)
	command.Flags().String("out", "recording.mp4", "")
	command.Flags().Int64("rid", 42, "")
	if err := command.Flags().Set(string(SelectStreams), "true"); err != nil {
		t.Fatal(err)
	}

	err := runDownloadRecordingCmd(command, nil)
	if err == nil || !strings.Contains(err.Error(), "manual stream selection not supported") {
		t.Fatalf("expected unsupported stream selection error, got %v", err)
	}
}

func TestRunDownloadRecordingReportsMissingFlags(t *testing.T) {
	addCommandExecutables(t)

	command := &cobra.Command{}
	if err := runDownloadRecordingCmd(command, nil); err == nil || !strings.Contains(err.Error(), "out") {
		t.Fatalf("expected missing output flag error, got %v", err)
	}

	command.Flags().String("out", "recording.mp4", "")
	if err := runDownloadRecordingCmd(command, nil); err == nil || !strings.Contains(err.Error(), "rid") {
		t.Fatalf("expected missing recording ID flag error, got %v", err)
	}
}

func TestRunDownloadRecordingReturnsLoginError(t *testing.T) {
	addCommandExecutables(t)
	useNonTerminalStdin(t)

	command := &cobra.Command{}
	addEmailAndDomainFlags(command)
	addDownloadFlags(command)
	command.Flags().String("out", "recording.mp4", "")
	command.Flags().Int64("rid", 42, "")
	if err := command.Flags().Set(string(Email), "test@example.com"); err != nil {
		t.Fatal(err)
	}

	err := runDownloadRecordingCmd(command, nil)
	if err == nil || !strings.Contains(err.Error(), "failed to read password") {
		t.Fatalf("expected password read error, got %v", err)
	}
}

func TestRunInteractiveRequiresExecutables(t *testing.T) {
	t.Setenv("PATH", t.TempDir())
	err := runInteractiveCmd(&cobra.Command{}, nil)
	if err == nil || !strings.Contains(err.Error(), "ffmpeg") {
		t.Fatalf("expected missing ffmpeg error, got %v", err)
	}
}

func TestRunInteractiveReturnsLoginError(t *testing.T) {
	addCommandExecutables(t)
	useNonTerminalStdin(t)

	command := &cobra.Command{}
	addEmailAndDomainFlags(command)
	if err := command.Flags().Set(string(Email), "test@example.com"); err != nil {
		t.Fatal(err)
	}

	err := runInteractiveCmd(command, nil)
	if err == nil || !strings.Contains(err.Error(), "failed to read password") {
		t.Fatalf("expected password read error, got %v", err)
	}
}

func TestRunListRecordingsReturnsLoginError(t *testing.T) {
	useNonTerminalStdin(t)
	command := &cobra.Command{}
	addEmailAndDomainFlags(command)
	if err := command.Flags().Set(string(Email), "test@example.com"); err != nil {
		t.Fatal(err)
	}

	err := runlistRecordingsCmd(command, nil)
	if err == nil || !strings.Contains(err.Error(), "failed to read password") {
		t.Fatalf("expected password read error, got %v", err)
	}
}
