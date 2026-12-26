VERSION_RAW = $(shell git describe --tags 2>/dev/null || echo '0.0.0')

zt-dl: $(wildcard **/*.go *.go)
	go build -ldflags \
		"-X github.com/rokeller/zt-dl/internal/cmd.version=${VERSION_RAW}-local"

.PHONY: release
release:
	CGO_ENABLED=0 go build -ldflags "-s -w \
		-X github.com/rokeller/zt-dl/internal/cmd.version=${VERSION_RAW}-local"

.PHONY: client
client:
	@pnpm -C internal/server/client/ build

.PHONY: lint
lint:
	@pnpm -C internal/server/client/ lint

.PHONY: test
test: zt-dl
	@pnpm -C internal/server/client/ test
	@go test ./...

.PHONY: cover
cover: zt-dl
	@pnpm -C internal/server/client/ test:coverage
	@go test ./... -coverprofile=coverage.full.out
	@cat coverage.full.out | grep -v "internal/testutil/" > coverage.out
	@go tool cover -func=coverage.out
	@go tool cover -html=coverage.out -o coverage.html
	@go-cover-treemap -coverprofile coverage.out > coverage.svg

.PHONY: update
update:
	@pnpm -C internal/server/client/ up --interactive --latest
	@go get -u ./...
	@go mod tidy

.PHONY: clean
clean:
	@rm -rf zt-dl
