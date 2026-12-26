package main

import (
	"bytes"
	"io"
	"os"
	"testing"
)

func TestMainDisplaysHelp(t *testing.T) {
	originalArgs := os.Args
	os.Args = []string{"zt-dl", "--help"}
	defer func() { os.Args = originalArgs }()

	reader, writer, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	originalStdout := os.Stdout
	os.Stdout = writer
	main()
	os.Stdout = originalStdout
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}

	output, err := io.ReadAll(reader)
	if err != nil {
		t.Fatal(err)
	}
	if err := reader.Close(); err != nil {
		t.Fatal(err)
	}
	if !bytes.Contains(output, []byte("Tool to help downloading recordings from Zattoo")) {
		t.Fatalf("expected main to print command help, got %q", output)
	}
}
