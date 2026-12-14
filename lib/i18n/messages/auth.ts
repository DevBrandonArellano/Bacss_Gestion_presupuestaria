import { defineMessages } from "@/lib/i18n/define";

/** Login, registro, verificación de correo y límite de intentos. */
export const auth = defineMessages({
  es: {
    tagline: "Controla, anticipa y optimiza tus finanzas.",
    features: [
      { title: "Presupuesto bajo control", text: "Asigna por categoría y mira en tiempo real cuánto llevas." },
      { title: "Alertas a tiempo", text: "Te avisamos antes de que una categoría se exceda." },
      { title: "Tú decides", text: "Las recomendaciones nunca mueven dinero sin tu confirmación." },
    ],
    login: { title: "Iniciar sesión", submit: "Entrar", pending: "Entrando...", noAccount: "¿No tienes cuenta?", signUpLink: "Regístrate" },
    register: { title: "Crear cuenta", submit: "Crear cuenta", pending: "Creando...", hasAccount: "¿Ya tienes cuenta?", signInLink: "Inicia sesión" },
    email: "Email",
    password: "Contraseña",
    checkEmail:
      "Te enviamos un correo para confirmar tu cuenta. Revisa tu bandeja de entrada (y spam) y sigue el enlace para poder iniciar sesión.",
    errors: {
      invalidEmail: "Ingresa un email válido.",
      shortPassword: "La contraseña debe tener al menos 8 caracteres.",
      invalidData: "Datos inválidos.",
      alreadyExists: "Ya existe una cuenta con ese email. Inicia sesión.",
      notVerified: "Confirma tu email antes de entrar. Te reenviamos el enlace.",
      wrongCredentials: "Email o contraseña incorrectos.",
      linkError: "El enlace no es válido o ya venció. Inicia sesión para recibir uno nuevo.",
      tooMany: { one: "Demasiados intentos. Vuelve a intentarlo en {count} minuto.", other: "Demasiados intentos. Vuelve a intentarlo en {count} minutos." },
    },
    verificationEmail: {
      subject: "Confirma tu cuenta — Gestión Presupuestaria",
      text: "Hola. Para activar tu cuenta abre este enlace:\n\n{url}\n\nSi no creaste esta cuenta, ignora este correo.",
    },
  },
  en: {
    tagline: "Track, anticipate and optimize your finances.",
    features: [
      { title: "Budget under control", text: "Allocate by category and see in real time how much you’ve spent." },
      { title: "Timely alerts", text: "We let you know before a category goes over budget." },
      { title: "You decide", text: "Recommendations never move money without your confirmation." },
    ],
    login: { title: "Sign in", submit: "Sign in", pending: "Signing in...", noAccount: "Don’t have an account?", signUpLink: "Sign up" },
    register: { title: "Create account", submit: "Create account", pending: "Creating...", hasAccount: "Already have an account?", signInLink: "Sign in" },
    email: "Email",
    password: "Password",
    checkEmail:
      "We sent you an email to confirm your account. Check your inbox (and spam folder) and follow the link to sign in.",
    errors: {
      invalidEmail: "Enter a valid email.",
      shortPassword: "Your password must be at least 8 characters long.",
      invalidData: "Invalid data.",
      alreadyExists: "An account with that email already exists. Sign in instead.",
      notVerified: "Confirm your email before signing in. We’ve sent you the link again.",
      wrongCredentials: "Incorrect email or password.",
      linkError: "This link is invalid or has expired. Sign in to get a new one.",
      tooMany: { one: "Too many attempts. Try again in {count} minute.", other: "Too many attempts. Try again in {count} minutes." },
    },
    verificationEmail: {
      subject: "Confirm your account — Budget Management",
      text: "Hi. To activate your account, open this link:\n\n{url}\n\nIf you didn’t create this account, you can ignore this email.",
    },
  },
  fr: {
    tagline: "Suivez, anticipez et optimisez vos finances.",
    features: [
      { title: "Un budget maîtrisé", text: "Répartissez par catégorie et voyez en temps réel où vous en êtes." },
      { title: "Des alertes à temps", text: "Nous vous prévenons avant qu’une catégorie ne dépasse son budget." },
      { title: "Vous décidez", text: "Les recommandations ne déplacent jamais d’argent sans votre confirmation." },
    ],
    login: { title: "Se connecter", submit: "Se connecter", pending: "Connexion...", noAccount: "Pas encore de compte ?", signUpLink: "Inscrivez-vous" },
    register: { title: "Créer un compte", submit: "Créer un compte", pending: "Création...", hasAccount: "Vous avez déjà un compte ?", signInLink: "Connectez-vous" },
    email: "E-mail",
    password: "Mot de passe",
    checkEmail:
      "Nous vous avons envoyé un e-mail pour confirmer votre compte. Consultez votre boîte de réception (et vos spams) et suivez le lien pour vous connecter.",
    errors: {
      invalidEmail: "Saisissez une adresse e-mail valide.",
      shortPassword: "Le mot de passe doit contenir au moins 8 caractères.",
      invalidData: "Données invalides.",
      alreadyExists: "Un compte existe déjà avec cet e-mail. Connectez-vous.",
      notVerified: "Confirmez votre e-mail avant de vous connecter. Nous vous avons renvoyé le lien.",
      wrongCredentials: "E-mail ou mot de passe incorrect.",
      linkError: "Ce lien n’est pas valide ou a expiré. Connectez-vous pour en recevoir un nouveau.",
      tooMany: { one: "Trop de tentatives. Réessayez dans {count} minute.", other: "Trop de tentatives. Réessayez dans {count} minutes." },
    },
    verificationEmail: {
      subject: "Confirmez votre compte — Gestion budgétaire",
      text: "Bonjour. Pour activer votre compte, ouvrez ce lien :\n\n{url}\n\nSi vous n’avez pas créé ce compte, ignorez cet e-mail.",
    },
  },
  pt: {
    tagline: "Controle, antecipe e otimize suas finanças.",
    features: [
      { title: "Orçamento sob controle", text: "Distribua por categoria e veja em tempo real quanto já gastou." },
      { title: "Alertas na hora certa", text: "Avisamos antes que uma categoria estoure o orçamento." },
      { title: "Você decide", text: "As recomendações nunca movimentam dinheiro sem a sua confirmação." },
    ],
    login: { title: "Entrar", submit: "Entrar", pending: "Entrando...", noAccount: "Não tem uma conta?", signUpLink: "Cadastre-se" },
    register: { title: "Criar conta", submit: "Criar conta", pending: "Criando...", hasAccount: "Já tem uma conta?", signInLink: "Entre" },
    email: "E-mail",
    password: "Senha",
    checkEmail:
      "Enviamos um e-mail para confirmar sua conta. Verifique sua caixa de entrada (e o spam) e siga o link para entrar.",
    errors: {
      invalidEmail: "Informe um e-mail válido.",
      shortPassword: "A senha deve ter pelo menos 8 caracteres.",
      invalidData: "Dados inválidos.",
      alreadyExists: "Já existe uma conta com esse e-mail. Entre com ela.",
      notVerified: "Confirme seu e-mail antes de entrar. Reenviamos o link.",
      wrongCredentials: "E-mail ou senha incorretos.",
      linkError: "Este link é inválido ou expirou. Entre para receber um novo.",
      tooMany: { one: "Muitas tentativas. Tente novamente em {count} minuto.", other: "Muitas tentativas. Tente novamente em {count} minutos." },
    },
    verificationEmail: {
      subject: "Confirme sua conta — Gestão Orçamentária",
      text: "Olá. Para ativar sua conta, abra este link:\n\n{url}\n\nSe você não criou esta conta, ignore este e-mail.",
    },
  },
});
