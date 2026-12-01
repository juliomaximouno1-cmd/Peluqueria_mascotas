import {
  createUser,
  findUserByEmail,
  findUserById,
  getAllUsers,
  updateUserById,
  deleteUserById,
} from "../models/user.model.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "secret123";

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
};

const createAccessToken = (payload) =>
  new Promise((resolve, reject) => {
    jwt.sign(payload, JWT_SECRET, { expiresIn: "1d" }, (err, token) => {
      if (err) return reject(err);
      resolve(token);
    });
  });

const formatUser = (user) => ({
  id: user.user_id,
  identification: user.identification,
  first_name: user.first_name,
  last_name: user.last_name,
  email: user.email,
  role_id: user.role_id,
  status: user.status,
  created_at: user.created_at,
  updated_at: user.updated_at,
});

export const register = async (req, res) => {
  try {
    const { identification, first_name, last_name, email, password, role_id } =
      req.body;

    if (!identification || !first_name || !last_name || !email || !password) {
      return res
        .status(400)
        .json({ message: "Todos los campos son obligatorios" });
    }

    const existingUser = await findUserByEmail(email);
    if (existingUser) {
      return res
        .status(400)
        .json({ message: "El correo ya está registrado" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = await createUser({
      identification,
      first_name,
      last_name,
      email,
      password: passwordHash,
      role_id: role_id ?? 2,
    });

    const token = await createAccessToken({ id: newUser.user_id });

    res.cookie("token", token, {
      ...cookieOptions,
      maxAge: 24 * 60 * 60 * 1000,
    });

    return res.status(201).json({
      token,
      user: formatUser(newUser),
    });
  } catch (error) {
    console.error(error);
    if (error.code === "23505") {
      return res
        .status(400)
        .json({ message: "El correo o identificación ya está registrado" });
    }
    return res.status(500).json({ message: "Error al registrar usuario" });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Todos los campos son obligatorios" });
    }

    const userFound = await findUserByEmail(email);
    if (!userFound) {
      return res
        .status(400)
        .json({ message: "Usuario o contraseña incorrectos" });
    }

    const isMatch = await bcrypt.compare(password, userFound.password);
    if (!isMatch) {
      return res
        .status(400)
        .json({ message: "Usuario o contraseña incorrectos" });
    }

    if (userFound.status !== "Active") {
      return res.status(403).json({ message: "El usuario está inactivo" });
    }

    const token = await createAccessToken({ id: userFound.user_id });

    res.cookie("token", token, {
      ...cookieOptions,
      maxAge: 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      token,
      user: formatUser(userFound),
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Error al iniciar sesión" });
  }
};

export const logout = (req, res) => {
  res.cookie("token", "", {
    ...cookieOptions,
    expires: new Date(0),
  });

  return res.status(200).json({ message: "Sesión cerrada correctamente" });
};

export const getUsers = async (req, res) => {
  try {
    const users = await getAllUsers();
    return res.status(200).json({
      users: users.map(formatUser),
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Error al obtener usuarios" });
  }
};

export const getUser = async (req, res) => {
  try {
    const { id } = req.params;
    const userFound = await findUserById(id);

    if (!userFound) {
      return res.status(404).json({ message: "Usuario no encontrado" });
    }

    return res.status(200).json({
      user: formatUser(userFound),
    });
  } catch (error) {
    console.error(error);
    if (error.code === "22P02") {
      return res.status(400).json({ message: "ID de usuario inválido" });
    }
    return res.status(500).json({ message: "Error al obtener usuario" });
  }
};

export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      identification,
      first_name,
      last_name,
      email,
      password,
      role_id,
      status,
    } = req.body;

    const dataToUpdate = {
      identification,
      first_name,
      last_name,
      email,
      role_id,
      status,
    };

    if (password) {
      dataToUpdate.password = await bcrypt.hash(password, 10);
    }

    const updatedUser = await updateUserById(id, dataToUpdate);

    if (!updatedUser) {
      return res
        .status(404)
        .json({ message: "Usuario no encontrado o sin datos para actualizar" });
    }

    return res.status(200).json({
      message: "Usuario actualizado correctamente",
      user: formatUser(updatedUser),
    });
  } catch (error) {
    console.error(error);
    if (error.code === "23505") {
      return res
        .status(400)
        .json({ message: "El correo o identificación ya está en uso" });
    }
    if (error.code === "22P02") {
      return res.status(400).json({ message: "ID de usuario inválido" });
    }
    return res.status(500).json({ message: "Error al actualizar usuario" });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await deleteUserById(id);

    if (!deleted) {
      return res.status(404).json({ message: "Usuario no encontrado" });
    }

    return res
      .status(200)
      .json({ message: "Usuario eliminado correctamente" });
  } catch (error) {
    console.error(error);
    if (error.code === "22P02") {
      return res.status(400).json({ message: "ID de usuario inválido" });
    }
    if (error.code === "23503") {
      return res.status(400).json({
        message: "No se puede eliminar el usuario porque tiene registros asociados",
      });
    }
    return res.status(500).json({ message: "Error al eliminar usuario" });
  }
};