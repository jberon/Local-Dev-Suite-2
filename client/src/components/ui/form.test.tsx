import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { useForm } from "react-hook-form";
import { Form, FormField, FormItem, FormLabel, FormControl, FormDescription, FormMessage } from "./form";
import { Input } from "./input";

function TestForm() {
  const form = useForm({ defaultValues: { name: "" } });
  return (
    <Form {...form}>
      <form>
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormDescription>Enter your name</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </form>
    </Form>
  );
}

describe("Form", () => {
  it("renders form with all parts", () => {
    render(<TestForm />);
    expect(screen.getByText("Name")).toBeInTheDocument();
    expect(screen.getByText("Enter your name")).toBeInTheDocument();
  });

  it("renders input within form control", () => {
    render(<TestForm />);
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });
});
