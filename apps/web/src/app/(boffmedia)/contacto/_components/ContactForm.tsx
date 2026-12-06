"use client"
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Banner, Button, Field, Input, Panel, Textarea } from "@boffmedia/ui";

export function ContactForm() {
  const t = useTranslations("boffmedia");
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    message: "",
  });
  const [sent, setSent] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Here you would typically send the form data to your server
    console.log("Form submitted:", formData);
    // Reset form after submission
    setFormData({ name: "", email: "", message: "" });
    setSent(true);
  };

  return (
    <Panel>
      <form onSubmit={handleSubmit} className="grid gap-5">
        <Field label={t("contact.nameLabel")}>
          <Input
            type="text"
            id="name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            required
          />
        </Field>
        <Field label={t("contact.emailLabel")}>
          <Input
            type="email"
            id="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            required
          />
        </Field>
        <Field label={t("contact.messageLabel")}>
          <Textarea
            id="message"
            name="message"
            value={formData.message}
            onChange={handleChange}
            rows={6}
            required
          />
        </Field>
        {sent && <Banner tone="ok">{t("contact.successMessage")}</Banner>}
        <div>
          <Button type="submit" variant="pri">
            {t("contact.submit")}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
