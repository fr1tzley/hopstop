import React, { useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  FaCar,
  FaDice,
  FaEllipsisH,
  FaFlag,
  FaHeart,
  FaSignOutAlt,
  FaTrash,
  FaUser,
} from "react-icons/fa";
import { NavLink } from "react-router-dom";

interface POIDropdownProps {
  userId: string;
  handleLike?: () => void;
  handleSwapButtonClick?: () => void;
  handleRemoveButtonClick?: () => void;
  isLiked: boolean;
}

const POIDropdown = ({
  userId,
  handleLike,
  handleSwapButtonClick,
  handleRemoveButtonClick,
  isLiked
}: POIDropdownProps) => {
  const [isLikedState, setIsLikedState] = useState(isLiked)



  const handleLikeInternally = () => {
    if (handleLike) {
      handleLike()
    }
    setIsLikedState((prev) => !prev)
  }
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild className="dropdown-trigger">
        <button aria-label="Account">
          <FaEllipsisH />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="dropdown-portal-poi frosted border">
          {userId && handleLike && (
            <DropdownMenu.Item>
              <button className="icon-button" onClick={handleLikeInternally}>
                <FaHeart /> {isLikedState ? "Unlike" : "Like"}
              </button>
            </DropdownMenu.Item>
          )}
          {handleSwapButtonClick && (
            <DropdownMenu.Item>
              <button className="icon-button" onClick={handleSwapButtonClick}>
                <FaDice /> Swap
              </button>
            </DropdownMenu.Item>
          )}
          {handleRemoveButtonClick && (
            <DropdownMenu.Item>
              <button className="icon-button" onClick={handleRemoveButtonClick}>
                <FaTrash /> Delete
              </button>
            </DropdownMenu.Item>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
};

export default POIDropdown;
