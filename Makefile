.PHONY: run stop

run:
	@echo "Starting chess server at http://localhost:8080"
	python3 -m http.server 8080

stop:
	@pkill -f "python3 -m http.server" 2>/dev/null || true
	@echo "Server stopped"
