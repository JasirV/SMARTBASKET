import { z } from "zod";

export interface LoginSchemaMessages {
  email: string;
  passwordMin: string;
}

export function createLoginSchema(messages: LoginSchemaMessages) {
  return z.object({
    email: z.email(messages.email),
    password: z.string().min(8, messages.passwordMin),
  });
}

export type LoginValues = z.infer<ReturnType<typeof createLoginSchema>>;

export interface RegisterSchemaMessages extends LoginSchemaMessages {
  nameMin: string;
  passwordMatch: string;
}

export function createRegisterSchema(messages: RegisterSchemaMessages) {
  return z
    .object({
      fullName: z.string().min(2, messages.nameMin),
      email: z.email(messages.email),
      password: z.string().min(8, messages.passwordMin),
      confirmPassword: z.string().min(1, messages.passwordMin),
    })
    .refine((data) => data.password === data.confirmPassword, {
      path: ["confirmPassword"],
      message: messages.passwordMatch,
    });
}

export type RegisterValues = z.infer<ReturnType<typeof createRegisterSchema>>;
