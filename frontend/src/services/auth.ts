import type { LoginResponse, User } from "../types/api";
import type { LoginInput, ProfileInput, RegisterInput } from "../schemas/auth";
import { tokenStorage } from "../utils/tokenStorage";
import { api } from "./api";

export const authService = {
  async login(input: LoginInput): Promise<User> {
    const { data } = await api.post<LoginResponse>("/auth/login/", input);
    tokenStorage.set(data.access, data.refresh);
    return data.user;
  },
  async register(input: RegisterInput): Promise<User> {
    const { password_confirm, year_of_study, ...rest } = input;
    const { data } = await api.post<User>("/auth/register/", {
      ...rest,
      password_confirm,
      year_of_study: year_of_study === "" || year_of_study === undefined ? undefined : Number(year_of_study),
    });
    return data;
  },
  async logout(): Promise<void> {
    const refresh = tokenStorage.getRefresh();
    try {
      if (refresh) await api.post("/auth/logout/", { refresh });
    } finally {
      tokenStorage.clear();
    }
  },
  async me(): Promise<User> {
    return (await api.get<User>("/auth/me/")).data;
  },
  async updateProfile(input: ProfileInput): Promise<User> {
    const { year_of_study, ...rest } = input;
    return (
      await api.patch<User>("/auth/me/", {
        ...rest,
        year_of_study: year_of_study === "" || year_of_study === undefined ? null : Number(year_of_study),
      })
    ).data;
  },
  async changePassword(old_password: string, new_password: string): Promise<void> {
    await api.post("/auth/change-password/", { old_password, new_password });
  },
};
