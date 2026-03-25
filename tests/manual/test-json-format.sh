#!/bin/bash

# Script de teste manual para validar output JSON formatado
# Uso: ./tests/manual/test-json-format.sh

set -e

echo "=== Teste Manual: Output JSON Formatado ==="
echo ""

# Cria arquivo MIME de teste temporário
TEST_FILE="/tmp/test-email.mime"
cat > "$TEST_FILE" << 'EOF'
From: sender@example.com
To: receiver@example.com
Subject: Teste de Formatação JSON

Este é um email de teste para validar a formatação JSON.
EOF

echo "1. Testando output JSON com email simples..."
echo ""

# Executa invoke.js e captura output
OUTPUT=$(node scripts/invoke.js "$TEST_FILE" 2>&1 || true)

# Extrai apenas o JSON do resultado
JSON_OUTPUT=$(echo "$OUTPUT" | sed -n '/=== Resultado ===/,/^$/p' | grep -v "===")

echo "Output capturado:"
echo "$JSON_OUTPUT"
echo ""

# Valida indentação de 2 espaços
echo "2. Validando indentação de 2 espaços..."
if echo "$JSON_OUTPUT" | grep -q '^  "success":'; then
    echo "✓ Propriedades de primeiro nível têm 2 espaços"
else
    echo "✗ FALHA: Indentação incorreta"
    exit 1
fi

# Valida que é JSON parseável
echo ""
echo "3. Validando que JSON é parseável..."
if echo "$JSON_OUTPUT" | python3 -m json.tool > /dev/null 2>&1; then
    echo "✓ JSON é válido e parseável"
else
    echo "✗ FALHA: JSON inválido"
    exit 1
fi

# Valida estrutura esperada
echo ""
echo "4. Validando estrutura do JSON..."
if echo "$JSON_OUTPUT" | grep -q '"success"'; then
    echo "✓ Campo 'success' presente"
else
    echo "✗ FALHA: Campo 'success' ausente"
    exit 1
fi

if echo "$JSON_OUTPUT" | grep -q '"email"'; then
    echo "✓ Campo 'email' presente"
else
    echo "✗ FALHA: Campo 'email' ausente"
    exit 1
fi

# Cleanup
rm -f "$TEST_FILE"

echo ""
echo "=== ✓ Todos os testes manuais passaram! ==="
echo ""
echo "Resumo:"
echo "- JSON tem indentação de 2 espaços ✓"
echo "- JSON é válido e parseável ✓"
echo "- Estrutura contém campos esperados ✓"
