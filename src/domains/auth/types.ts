export type LoginInput = {
  key: string;
  secret: string;
  client_id: number;
};

/** The result of `auth.login`. */
export type LoginResult = {
  /** The auth key, which the client also keeps for its next requests. */
  authKey: string;
  userId: string;
  /** True when the login only completes after `auth.verify2FACode`. */
  secondFactorAuthenticationRequired: boolean;
  /** True when the app shows an introduction to two-factor authentication first. */
  showSecondFactorAuthenticationIntro: boolean;
};

/** The JSON body of `POST /user/login`. */
export type RawLoginResponse = {
  user_id: string;
  second_factor_authentication_required: boolean;
  show_second_factor_authentication_intro: boolean;
};

export type Generate2FACodeInput = {
  channel: "SMS" | string;
};

export type Verify2FACodeInput = {
  otp: string;
};

export type Verify2FAResult = {
  authKey: string;
};

export type GeneratePhoneVerificationInput = {
  phone_number: string;
};

export type VerifyPhoneNumberInput = {
  otp: string;
  phone_number: string;
};

export type ResetPasswordInput = {
  new_secret: string;
  token: string;
};

/** Options for {@link AuthService.changeEmail}. */
export type ChangeEmailOptions = {
  /** The current email address. */
  email: string;
  newEmail: string;
  password: string;
};

export type ChangeEmailInput = {
  email: string;
  new_email: string;
  secret: string;
};

export type GeneratePhoneNumberResetInput = {
  phone_number: string;
  token: string;
  client_id: number;
  client_version: string;
};

/** Options for {@link AuthService.verifyPhoneNumberReset}. */
export type VerifyPhoneNumberResetOptions = {
  /** The token in the link the user got. */
  token: string;
  phoneNumber: string;
  /** The code sent to the phone number. */
  code: string;
};

export type VerifyPhoneNumberResetInput = GeneratePhoneNumberResetInput & {
  device_id: string;
  device_name: string;
  otp: string;
};
