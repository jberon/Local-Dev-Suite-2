import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { DeployTab } from "./deploy-tab";

describe("DeployTab", () => {
  it("renders without crashing", () => {
    render(<DeployTab />);

    expect(screen.getByText(/Deployment Options/i)).toBeInTheDocument();
  });

  it("displays deployment options heading", () => {
    render(<DeployTab />);

    expect(screen.getByText(/Deployment Options/i)).toBeInTheDocument();
  });

  it("displays self-hosted option", () => {
    render(<DeployTab />);

    expect(screen.getByText(/Self-Hosted/i)).toBeInTheDocument();
  });

  it("displays cloud platforms option", () => {
    render(<DeployTab />);

    expect(screen.getByText(/Cloud Platforms/i)).toBeInTheDocument();
  });

  it("displays static hosting option", () => {
    render(<DeployTab />);

    expect(screen.getByText(/Static Hosting/i)).toBeInTheDocument();
  });

  it("displays Railway link", () => {
    render(<DeployTab />);

    expect(screen.getByTestId("link-railway")).toBeInTheDocument();
  });

  it("displays Render link", () => {
    render(<DeployTab />);

    expect(screen.getByTestId("link-render")).toBeInTheDocument();
  });

  it("displays Fly.io link", () => {
    render(<DeployTab />);

    expect(screen.getByTestId("link-flyio")).toBeInTheDocument();
  });

  it("displays DigitalOcean link", () => {
    render(<DeployTab />);

    expect(screen.getByTestId("link-digitalocean")).toBeInTheDocument();
  });

  it("displays Vercel link", () => {
    render(<DeployTab />);

    expect(screen.getByTestId("link-vercel")).toBeInTheDocument();
  });

  it("displays Netlify link", () => {
    render(<DeployTab />);

    expect(screen.getByTestId("link-netlify")).toBeInTheDocument();
  });
});
