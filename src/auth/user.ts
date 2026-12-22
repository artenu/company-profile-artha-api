/** A CMS admin, as the rest of the app sees it. The password hash never leaves UsersRepository. */
export interface User {
  id: number;
  email: string;
}

// Tells @nestjs/authentication the user type once: @CurrentUser() and the providers follow it.
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
  }
}
