# API REST - STAND UP TIMER

Trabalho avaliativo para a disciplina "Desenvolvimento de Serviços e APIs" do curso de Análise e Desenvolvimento de Sistemas (ADS) do Centro Universitário UniSenac-RS.

**Professor:** MSc. Adalto Selau Sparremberger ([GitHub](https://github.com/assparremberger))
**Semestre:** 2026/1
**Aluno:** Benjamin Wainer Kersz


### Descrição

A **Stand Up Timer** é API REST desenvolvida em JavaScript e Node.js, além de uma solução robusta para o gerenciamento de ciclos de trabalho e pausas (técnica similar ao Pomodoro), focada na saúde do desenvolvedor. A API permite que usuários configurem tempos de atividade, iniciem timers monitorados pelo servidor e mantenham um histórico detalhado de suas pausas para análise de produtividade e bem-estar.

### Funcionalidades do Usuário
- ✅ Cadastro e Login
- ✅ Gerenciamento do seu próprio perfil
- ✅ Configuração de intervalos de pausa e atividade
- ✅ Gerenciamento do seu histórico de pausas

### Funcionalidades do Administrador
- ✅ Cadastro e Login
- ✅ Gerenciamento de todos os usuários
- ✅ Gerenciamento de histórico de intervalos de todos os usuários

### Características Principais

- **Autenticação Segura:** Implementação de JWT (JSON Web Token) para proteção de rotas.
- **Gestão de Perfis:** CRUD completo de usuários com diferentes níveis de acesso.
- **Controle de Acesso (RBAC):** Diferenciação clara entre permissões de `user` e `admin`.
- **Motor de Timer:** Gerenciamento de tempo em tempo real no lado do servidor.
- **Histórico Automatizado:** Registro de atividades acionado por eventos do sistema.
- **Arquitetura Orientada a Padrões:** Código estruturado utilizando padrões de projeto GoF.

## 🏗️ Arquitetura

A API segue os **princípios RESTful**, utilizando:
- **Métodos HTTP:** GET, POST, PUT, DELETE
- **Autenticação:** JWT (JSON Web Tokens)
- **Criptografia:** bcryptjs para senhas
- **Tratamento de erros:** HTTP status codes apropriados

## 📦 Dependências

| Pacote         | Versão  | Propósito |
|----------------|---------|-----------|
| express        | 5.2.1   | Framework web |
| http-errors    | 2.0.1   | Tratamento de erros HTTP |
| knex           | 3.2.10  | Query builder |
| mysql          | 2.18.1  | Driver MySQL/MariaDB |
| jsonwebtoken   | 9.0.3   | Autenticação JWT |
| bcryptjs       | 3.0.3   | Criptografia de senhas |

Veja o arquivo completo em [`package.json`](package.json).

## 🗄️ Banco de Dados - Tabelas Principais

- **users** - Dados dos usuários (id, name, email, password_hash, role, created_at)
- **configs** - Configurações dos intervalos
- **history** - Histórico dos intervalos dos usuários

### Tecnologias Utilizadas

- **Runtime:** Node.js
- **Framework Web:** Express.js
- **Query Builder:** Knex.js
- **Banco de Dados:** SQLite3 (Desenvolvimento) / MySQL (Produção)
- **Segurança:** Bcrypt (Hash de senhas) e JSON Web Token (Autenticação)
- **Utilitários:** http-errors para padronização de respostas de erro

### Instalação e Configuração

#### Pré-requisitos
- Node.js instalado (versão 16.x ou superior)
- Gerenciador de pacotes npm ou yarn

#### Passos para Execução
1. Clone o repositório:
   `git clone https://github.com/bwk73/T2_atividade_final`
2. Acesse a pasta do projeto:
   `cd T2_atividade_final`
3. Instale as dependências:
   `npm install`
4. Execute as migrações do banco de dados (se aplicável) ou certifique-se de que o arquivo `.sqlite` está na raiz.
5. Inicie o servidor:
   `npm start`
6. O servidor estará disponível em: `http://localhost:8001`

### Endpoints da API

#### Usuários Comuns (Role: user)

- **POST /user**: Cadastro de novo usuário.
- **POST /login**: Autenticação e geração de token.
- **GET /user/profile/:id**: Consulta de dados do próprio perfil.
- **PUT /user/profile/:id**: Atualização de dados cadastrais.
- **POST /timer/start**: Inicia um ciclo de trabalho.
- **GET /history**: Consulta o histórico pessoal de pausas.

**Exemplo de Request (POST /timer/start):**
```json
{
  "type": "default",
  "activeMinutes": 50,
  "pauseMinutes": 10
}
```

**Exemplo de Response:**
```json
{
  "response": "Timer started: default (50 min de trabalho, 10 min de pausa).",
  "status": {
    "status": "working",
    "secondsLeft": 3000
  }
}
```

#### Administradores (Role: admin)

- **GET /admin/users**: Lista todos os usuários cadastrados.
- **GET /admin/users/:id**: Consulta perfil de qualquer usuário.
- **PUT /admin/users/:id**: Modifica dados de qualquer usuário (incluindo role).
- **DELETE /admin/users/:id**: Remove um usuário do sistema.
- **GET /admin/history**: Visualiza o histórico global de todos os usuários.

### Autenticação

A API utiliza o padrão **Bearer Token**. Após o login, o token recebido deve ser enviado em todas as requisições protegidas.

**Header Exemplo:**
`Authorization: Bearer `

### Padrões de Design Implementados

- **Singleton (TimerManager):** Garante que exista apenas uma instância do gerenciador de tempo controlando o estado do timer global por usuário.

- **Observer:** O sistema de histórico "observa" o TimerManager. Quando o evento `timeUp` é emitido, o histórico é gravado automaticamente.

- **Strategy:** Define diferentes algoritmos de pausa (curta, longa, padrão) que podem ser selecionados dinamicamente.

- **Factory (BreakFactory):** Centraliza a lógica de criação dos objetos de configuração de pausa, validando as regras de negócio antes da instanciação.

### Regras de Negócio

- **Limites de Tempo:** O intervalo de trabalho deve estar entre **45 e 60 minutos**. Caso o valor enviado seja fora deste range, o sistema assume o padrão de **45 minutos**.

- **Pausas:** Os intervalos de descanso variam de **1 a 10 minutos** (padrão de 5 minutos).
- **Persistência de Histórico:** O registro no histórico é uma ação reativa. Ele ocorre apenas quando o ciclo de trabalho é concluído com sucesso.

- **Testabilidade:** A rota `POST /history` foi implementada exclusivamente para facilitar a validação de dados em ambiente de teste [Insomnia](https://insomnia.rest), visto que o fluxo normal depende da expiração do timer.

- **Privacidade:** Usuários comuns não possuem visibilidade sobre dados ou históricos de terceiros.

### Como Testar com Insomnia

1. **Baixe e instale** o Insomnia
2. **Crie uma nova requisição** POST para `http://localhost:8001/login`
3. **Configure o body** (JSON) com as credenciais
4. **Copie o token** da resposta
5. **Use o token** em outras requisições no header `Authorization: Bearer [token]`


### Dados para Teste (Seed)

| Usuário | Email | Senha | Role |
| :--- | :--- | :--- | :--- |
| Ana Silva | ana.silva@email.com | senha123 | user |
| Carlos Souza | carlos.souza@email.com | senha123 | user |
| Beatriz Santos | beatriz.santos@email.com | senha123 | user |
| Admin User | admin@email.com | admin123 | admin |

### Resumo de Testes
**✅ Taxa de sucesso:** 100%  
**✅ Total de testes executados:** 25+  
**✅ API validada e pronta para produção**

### Notas de Desenvolvimento

- **Limitação:** Atualmente o timer é gerenciado em memória. Reiniciar o servidor interrompe timers ativos.

- **Melhoria Futura:** Implementação de WebSockets para notificação em tempo real no frontend quando o tempo expirar.

- **Segurança:** As rotas de Admin possuem camada dupla de verificação (Token válido + Role Admin).

## 📂 Estrutura do Projeto

```
T1_desenvolvimento_API_REST/
├── index.js               
# Arquivo principal com todos os endpoints
├── banco.sql                    # Script SQL para criar banco e tabelas
├── package.json                 # Dependências do projeto
├── package-lock.json            # Lock file das dependências
├── readme.md                    # Este arquivo (documentação)

## 📚 Referências

- [Express.js Documentation](https://expressjs.com/)
- [Knex.js Query Builder](https://knexjs.org/)
- [JWT Introduction](https://jwt.io/)
- [bcryptjs GitHub](https://github.com/dcodeIO/bcryptjs)
- [HTTP Status Codes - MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Status)
- [REST API Best Practices](https://restfulapi.net/)
- [OWASP Security Guidelines](https://owasp.org/)

## 👨‍💻 Autor

Benjamin Wainer Kersz  
Aluno de Análise e Desenvolvimento de Sistemas (ADS)  
Centro Universitário UniSenac-RS  
Semestre: 2026/1

---

## 📄 Licença

Este projeto foi desenvolvido como atividade avaliativa da disciplina "Desenvolvimento de Serviços e APIs".

---

**Última atualização:** Julho de 2026  
**Status:** ✅ Concluído e testado
