const express = require("express")
const knex = require("knex")
const http_errors = require("http-errors")
const jwt = require("jsonwebtoken")
const bcrypt = require("bcryptjs")
const EventEmitter = require("events") // módulo nativo do Node, usado no padrão Observer

const PORT = 8001
const HOSTNAME = "localhost"
const SECRET_KEY = "my-secret-key"

const api = express()
api.use(express.json())
api.use(express.urlencoded({ extended: true }))

const conn = knex({
    client: "mysql",
    connection: {
        host: HOSTNAME,
        user: "root",
        password: "",
        database: "bd_stand_up"
    }
})

// ======================================================================
// PADRÕES DE PROJETO
// ======================================================================

// ---- SINGLETON + OBSERVER ----
// Só pode existir UM timer rodando por vez (Singleton). O timer "avisa"
// quem estiver interessado quando o tempo passa, usando o EventEmitter,
// que é a implementação de Observer que já vem pronta dentro do Node.
class TimerManager extends EventEmitter {
    constructor() {
        super()
        if (TimerManager.instance) {
            return TimerManager.instance
        }
        this.status = "idle" // idle | working | paused
        this.secondsLeft = 0
        this.interval = null
        TimerManager.instance = this
    }

    static getInstance() {
        if (!TimerManager.instance) {
            TimerManager.instance = new TimerManager()
        }
        return TimerManager.instance
    }

    start(activeMinutes) {
        this.stop()
        this.status = "working"
        this.secondsLeft = activeMinutes * 60
        this.emit("started", { activeMinutes: activeMinutes })

        this.interval = setInterval(() => {
            this.secondsLeft = this.secondsLeft - 1

            if (this.secondsLeft <= 0) {
                clearInterval(this.interval)
                this.status = "paused"
                this.emit("timeUp")
            }
        }, 1000)
    }

    stop() {
        if (this.interval) {
            clearInterval(this.interval)
        }
        this.status = "idle"
        this.secondsLeft = 0
    }

    getStatus() {
        return { status: this.status, secondsLeft: this.secondsLeft }
    }
}

// ---- STRATEGY ----
// Cada classe abaixo sabe fazer uma única coisa: alertar de um jeito
// diferente. O resto do código não precisa saber qual está sendo usada.
class ConsoleAlertStrategy {
    alert(message) {
        process.stdout.write("\x07") // beep do terminal
        console.log("🚨 " + message)
    }
}

class SilentAlertStrategy {
    alert(message) {
        this.lastMessage = message
    }
}

// ---- FACTORY ----
// Em vez de espalhar números "mágicos" (45 minutos, 5 minutos...) pelo
// código inteiro, essa classe centraliza a criação de cada tipo de pausa.
class BreakFactory {
    static create(type, custom) {
        custom = custom || {}
        if (type === "short") {
            return { type: "short", activeMinutes: 25, pauseMinutes: 1 }
        }
        if (type === "long") {
            return { type: "long", activeMinutes: 60, pauseMinutes: 10 }
        }
        if (type === "custom") {
            const activeMinutes = custom.activeMinutes || 45
            const pauseMinutes = custom.pauseMinutes || 5
            if (pauseMinutes < 1 || pauseMinutes > 10) {
                throw new Error("pauseMinutes deve ficar entre 1 e 10.")
            }
            return { type: "custom", activeMinutes: activeMinutes, pauseMinutes: pauseMinutes }
        }
        // "default" e qualquer valor não reconhecido caem aqui:
        return { type: "default", activeMinutes: 45, pauseMinutes: 5 }
    }
}

// Uma única instância viva do timer para todo o servidor (Singleton em ação).
const timer = TimerManager.getInstance()
const alertStrategy = new ConsoleAlertStrategy()

// Observer registrado uma única vez: sempre que o timer emitir "timeUp",
// pede pra estratégia de alerta atual avisar o usuário.
timer.on("timeUp", () => {
    alertStrategy.alert("Hora de levantar e caminhar! Cuide da sua coluna.")
})


// ======================================================================
// MIDDLEWARE DE AUTENTICAÇÃO: verifica token JWT
// ======================================================================
const checkToken = (req, res, next) => {
    const token = req.headers.authorization?.split(" ")[1]
    if (!token) {
        return next(http_errors(401, "Not authenticated."))
    }
    try {
        const user = jwt.verify(token, SECRET_KEY)
        req.user = user
        next()
    } catch (err) {
        return next(http_errors(401, "Invalid or expired token."))
    }
}

// ======================================================================
// MIDDLEWARE DE AUTORIZAÇÃO: verifica Admin
// ======================================================================
const checkAdmin = (req, res, next) => {
    if (!req.user || req.user.role !== "admin") {
        return next(http_errors(403, "Access denied. Admins only."))
    }
    next()
}


// ======================================================================
// RAIZ: BOAS-VINDAS
// ======================================================================
api.get("/", (req, res, next) => {
    res.json({ answer: "Take care of your health with StandUp!" })
})


// ======================================================================
// CADASTRO E LOGIN (público)
// ======================================================================

// cadastro de usuário com hash de senha:
api.post("/user", (req, res, next) => {
    const { name, email, password } = req.body
    if (!name || !email || !password) {
        return next(http_errors(400, "Name, email, and password are required."))
    }
    bcrypt.hash(password, 10, (err, password_hash) => {
        if (err) {
            return next(http_errors(500, "Error encrypting password."))
        }
        conn("users")
            .insert({
                name: name,
                email: email,
                password_hash: password_hash,
                role: "user"
            })
            .then(data => {
                res.status(201).json({
                    response: "User registered.",
                    id: data[0]
                })
            })
            .catch(err => {
                if (err.code === "ER_DUP_ENTRY") {
                    return next(http_errors(400, "This email is already registered."))
                }
                next(http_errors(400, "Error during registration: " + err.message))
            })
    })
})

// login:
api.post("/login", (req, res, next) => {
    const { email, password } = req.body
    if (!email || !password) {
        return next(http_errors(400, "Email and password are required."))
    }
    conn("users")
        .where("email", email)
        .first()
        .then(user => {
            if (!user) {
                return next(http_errors(401, "Incorrect email or password."))
            }
            bcrypt.compare(password, user.password_hash, (err, validPassword) => {
                if (err) {
                    return next(http_errors(500, "Error verifying password."))
                }
                if (!validPassword) {
                    return next(http_errors(401, "Incorrect email or password."))
                }
                const token = jwt.sign(
                    {
                        id: user.id,
                        email: user.email,
                        role: user.role
                    },
                    SECRET_KEY,
                    { expiresIn: "12h" }
                )
                res.status(200).json({
                    response: "Login successful.",
                    token: token,
                    user: {
                        id: user.id,
                        email: user.email,
                        role: user.role
                    }
                })
            })
        })
        .catch(err => {
            next(http_errors(500, "Error logging in: " + err.message))
        })
})


// ======================================================================
// REQUISIÇÕES DE USUÁRIO (autenticado)
// ======================================================================

// usuário acessa seu próprio perfil:
api.get("/user/profile/:idUser", checkToken, (req, res, next) => {
    const idUs = req.params.idUser
    conn("users")
        .select("id", "name", "email", "role", "created_at")
        .where("id", idUs)
        .first()
        .then(data => res.json(data))
        .catch(next)
})

// usuário atualiza seu próprio perfil:
api.put("/user/profile/:idUser", checkToken, (req, res, next) => {
    const idUs = req.params.idUser
    const { name, email } = req.body // nunca aceitamos role ou senha por aqui
    conn("users")
        .where("id", idUs)
        .update({ name: name, email: email })
        .then(data => {
            if (!data) {
                return next(http_errors(404, "Error updating profile."))
            }
            res.status(200).json({
                response: "Your profile has been successfully updated."
            })
        })
        .catch(next)
})

// usuário exclui seu próprio perfil:
api.delete("/user/profile/:idUser", checkToken, (req, res, next) => {
    const idUs = req.params.idUser
    conn("users")
        .where("id", idUs)
        .delete()
        .then(data => {
            if (!data) {
                return next(http_errors(404, "Error deleting profile."))
            }
            res.status(200).json({
                response: "Your profile has been successfully deleted."
            })
        })
        .catch(next)
})

// usuário configura intervalo de pausa:
api.post("/user/pause/config", checkToken, (req, res, next) => {
    const { active_minutes, pause_minutes } = req.body
    conn("configs")
        .insert({
            active_minutes: active_minutes,
            pause_minutes: pause_minutes,
            user_id: req.user.id
        })
        .then(data => {
            res.status(201).json({
                response: "New break interval successfully configured.",
                id: data[0]
            })
        })
        .catch(next)
})

// usuário consulta um intervalo de pausa específico:
api.get("/user/pause/config/:idConfig", checkToken, (req, res, next) => {
    const idCon = req.params.idConfig
    conn("configs")
        .where("id", idCon)
        .andWhere("user_id", req.user.id) // só pode ver a própria config
        .first()
        .then(data => {
            if (!data) {
                return next(http_errors(404, "Config not found."))
            }
            res.json(data)
        })
        .catch(next)
})

// usuário atualiza o intervalo de pausa:
api.put("/user/pause/config/:idConfig", checkToken, (req, res, next) => {
    const idCon = req.params.idConfig
    const { active_minutes, pause_minutes } = req.body
    conn("configs")
        .where("id", idCon)
        .andWhere("user_id", req.user.id)
        .update({ active_minutes: active_minutes, pause_minutes: pause_minutes })
        .then(data => {
            if (!data) {
                return next(http_errors(404, "Error updating break interval."))
            }
            res.status(200).json({
                response: "Break interval successfully updated."
            })
        })
        .catch(next)
})

// usuário exclui o intervalo de pausa:
api.delete("/user/pause/config/:idConfig", checkToken, (req, res, next) => {
    const idCon = req.params.idConfig
    conn("configs")
        .where("id", idCon)
        .andWhere("user_id", req.user.id)
        .delete()
        .then(data => {
            if (!data) {
                return next(http_errors(404, "Error deleting break interval."))
            }
            res.status(200).json({
                response: "Break interval successfully removed."
            })
        })
        .catch(next)
})

// ======================================================================
// ATENÇÃO: ROTA ADICIONAL PARA TESTES
// ======================================================================
// O histórico de pausas foi originalmente projetado para ser preenchido
// AUTOMATICAMENTE pelo timer quando o tempo termina (ver requisições do
// timer abaixo). Essa rota POST /history foi adicionada APENAS para fins
// de teste com o Insomnia, permitindo inserir registros manualmente.
// Em produção, o histórico deve ser populado exclusivamente pelo evento
// "timeUp" do TimerManager (Observer Pattern).
// ======================================================================
api.post("/history", checkToken, (req, res, next) => {
    const { occurred_at, active_minutes, pause_minutes } = req.body
    if (!occurred_at || !active_minutes || !pause_minutes) {
        return next(http_errors(400, "occurred_at, active_minutes, and pause_minutes are required."))
    }
    conn("history")
        .insert({
            occurred_at: occurred_at,
            active_minutes: active_minutes,
            pause_minutes: pause_minutes,
            user_id: req.user.id
        })
        .then(id => {
            res.status(201).json({
                response: "History record created.",
                id: id[0]
            })
        })
        .catch(err => next(http_errors(500, err.message)))
})


// usuário consulta seu histórico de pausas:
api.get("/user/pause/history", checkToken, (req, res, next) => {
    conn("history")
        .where("user_id", req.user.id)
        .orderBy("occurred_at", "desc")
        .then(data => res.json(data))
        .catch(next)
})

// usuário limpa todo o seu histórico de pausas:
api.delete("/user/pause/history", checkToken, (req, res, next) => {
    conn("history")
        .where("user_id", req.user.id)
        .delete()
        .then(data => {
            res.status(200).json({
                response: "Break history cleared."
            })
        })
        .catch(next)
})


// ======================================================================
// REQUISIÇÕES DO TIMER (é aqui que os 4 padrões trabalham juntos)
// ======================================================================

// inicia o timer com um tipo de pausa (Factory decide os minutos):
api.post("/timer/start", checkToken, (req, res, next) => {
    const { type, activeMinutes, pauseMinutes } = req.body
    let breakConfig
    try {
        breakConfig = BreakFactory.create(type || "default", {
            activeMinutes: activeMinutes,
            pauseMinutes: pauseMinutes
        })
    } catch (err) {
        return next(http_errors(400, err.message))
    }

    // registra no histórico automaticamente quando o tempo acabar
    // (Observer: reage ao evento "timeUp" emitido pelo TimerManager)
    timer.once("timeUp", () => {
        conn("history")
            .insert({
                occurred_at: new Date(),
                active_minutes: breakConfig.activeMinutes,
                pause_minutes: breakConfig.pauseMinutes,
                user_id: req.user.id
            })
            .catch(err => console.error("Erro ao gravar histórico:", err.message))
    })
    timer.start(breakConfig.activeMinutes)
    res.status(200).json({
        response: "Timer started: " + breakConfig.type +
            " (" + breakConfig.activeMinutes + " min de trabalho, " +
            breakConfig.pauseMinutes + " min de pausa).",
        status: timer.getStatus()
    })
})

// consulta o status atual do timer:
api.get("/timer/status", checkToken, (req, res, next) => {
    res.json(timer.getStatus())
})

// interrompe o timer manualmente:
api.post("/timer/stop", checkToken, (req, res, next) => {
    timer.stop()
    res.status(200).json({
        response: "Timer stopped.",
        status: timer.getStatus()
    })
})


// ======================================================================
// REQUISIÇÕES DE ADMIN (autenticado + papel admin)
// ======================================================================
// checkAdmin já garante que só admin chega até aqui -- por isso não
// repetimos "if (req.user.role !== 'admin')" dentro de cada rota.

// admin consulta todos os perfis:
api.get("/admin/users", checkToken, checkAdmin, (req, res, next) => {
    conn("users")
        .select("id", "name", "email", "role", "created_at")
        .then(data => res.json(data))
        .catch(next)
})

// admin consulta perfil por id:
api.get("/admin/users/:idUser", checkToken, checkAdmin, (req, res, next) => {
    const idUs = req.params.idUser
    conn("users")
        .select("id", "name", "email", "role", "created_at")
        .where("id", idUs)
        .first()
        .then(data => {
            if (!data) {
                return next(http_errors(404, "User not found."))
            }
            res.json(data)
        })
        .catch(next)
})

// admin atualiza perfil de um usuário por id:
api.put("/admin/users/:idUser", checkToken, checkAdmin, (req, res, next) => {
    const idUs = req.params.idUser
    const { name, email, role } = req.body
    conn("users")
        .where("id", idUs)
        .update({ name: name, email: email, role: role })
        .then(data => {
            if (!data) {
                return next(http_errors(404, "Error updating user profile."))
            }
            res.status(200).json({
                response: "User profile successfully updated."
            })
        })
        .catch(next)
})

// admin exclui perfil de usuário por id:
api.delete("/admin/users/:idUser", checkToken, checkAdmin, (req, res, next) => {
    const idUs = req.params.idUser
    conn("users")
        .where("id", idUs)
        .delete()
        .then(data => {
            if (!data) {
                return next(http_errors(404, "Error deleting user profile."))
            }
            res.status(200).json({
                response: "User profile successfully deleted."
            })
        })
        .catch(next)
})

// admin consulta o histórico de pausas de todos os usuários:
api.get("/admin/history", checkToken, checkAdmin, (req, res, next) => {
    conn("history")
        .leftJoin("users", "history.user_id", "=", "users.id")
        .select("history.*", "users.name AS user_name")
        .orderBy("occurred_at", "desc")
        .then(data => res.json(data))
        .catch(next)
})


// ======================================================================
// TRATAMENTO DE ERROS (rota não encontrada + handler central)
// ======================================================================
api.use((req, res, next) => {
    next(http_errors(404, "Route not found."))
})

api.use((err, req, res, next) => {
    res.status(err.status || 500).json({
        statusCode: err.status || 500,
        message: err.message
    })
})


// ======================================================================
// INICIANDO O SERVIDOR
// ======================================================================
api.listen(PORT, () => {
    console.log(`Servidor rodando em: http://${HOSTNAME}:${PORT}`)
})
