import React from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { FaCar, FaFlag, FaSignOutAlt, FaUser } from "react-icons/fa";
import { NavLink } from "react-router-dom";

interface AccountDropdownProps {
  signOut: () => void;
  name: string;
}

const AccountDropdown = ({ signOut, name }: AccountDropdownProps) => {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild className="dropdown-trigger">
        <button aria-label="Account">
          <FaUser />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="dropdown-portal frosted">
          <DropdownMenu.Item>
            <div className="big-text">{name}</div>
          </DropdownMenu.Item>
          <DropdownMenu.Item>
            <NavLink to="/routes" className="dropdown-nav">
              <FaCar />
              <p>Saved Trips</p>
            </NavLink>
          </DropdownMenu.Item>
          <DropdownMenu.Item>
            <NavLink to="/pois" className="dropdown-nav">
              <FaFlag />
              <p>Liked POIs</p>
            </NavLink>
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={signOut} className="logout">
            Sign Out
            <FaSignOutAlt />
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
};

export default AccountDropdown;
